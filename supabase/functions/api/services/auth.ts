// 註冊、信箱驗證、登入、忘記密碼與修改密碼（FR-AUTH-01..09、FR-ACC-01、NFR-AUTH-02、03）。
// 前端不直接接觸 Supabase Auth；登入結果由路由寫進 HttpOnly Cookie。
import type { AuthError, Session, User } from '@supabase/supabase-js';

import { notifyAccountSecurity } from '../../_shared/accountSecurity.ts';
import { EndpointError } from '../../_shared/errors.ts';
import { captchaActions, type CaptchaAction } from '../../../../src/types/api/auth.ts';
import type {
  ChangePasswordRequest,
  CurrentUser,
  LoginRequest,
  SignupRequest,
  VerifyResetCodeRequest,
} from '../../../../src/types/api/auth.ts';
import { createAuthClient, verifyPassword, type ApiDeps } from '../deps.ts';
import type { SessionInfo } from '../session.ts';
import { hasProfile, signInMethods } from './account.ts';
import { pendingConsentsOf } from './consents.ts';
import { deviceLabelOf } from './devices.ts';

export interface SignedIn {
  user: CurrentUser;
  session: Session;
}

/** 回給前端的目前使用者：帳號資料加上有沒有建立角色、有沒有密碼、有沒有連 Google、還要同意哪些條款 */
export async function currentUserOf(
  deps: ApiDeps,
  user: Pick<User, 'id' | 'email' | 'email_confirmed_at'>,
): Promise<CurrentUser> {
  const [profileExists, methods, pendingConsents] = await Promise.all([
    hasProfile(deps.admin, user.id),
    signInMethods(deps, user.id),
    pendingConsentsOf(deps.admin, user.id),
  ]);
  return {
    id: user.id,
    email: user.email ?? '',
    emailVerified: Boolean(user.email_confirmed_at),
    hasProfile: profileExists,
    ...methods,
    pendingConsents,
  };
}

/** 鎖定與驗證碼都以 Email 計算：小寫後取 SHA-256，不存明文 */
export async function emailHash(email: string): Promise<string> {
  const bytes = new TextEncoder().encode(email.trim().toLowerCase());
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

interface EmailStatus {
  status: 'none' | 'unverified' | 'verified';
  user_id: string | null;
}

async function emailStatus(deps: ApiDeps, email: string): Promise<EmailStatus> {
  const { data, error } = await deps.admin.rpc('auth_email_status', { p_email: email });
  if (error) throw error;
  return (data as EmailStatus[])[0];
}

/**
 * 機器人驗證（NFR-AUTH-07、AC-AUTH-21）：放在每個操作最前面，沒通過時不查鎖定、不呼叫 Supabase Auth、不寄信
 * （215-abuse-protection design.md「Turnstile 驗證由 api 函式向 siteverify 確認」）。
 */
async function requireCaptcha(
  deps: ApiDeps,
  token: string | undefined,
  action: CaptchaAction,
): Promise<void> {
  if (!(await deps.captcha.verify(token, action, deps.clientIp))) {
    throw new EndpointError('captcha_failed');
  }
}

/**
 * 註冊第一步（FR-AUTH-01、03、04、AC-AUTH-03、05）：建立未驗證的帳號並寄驗證信，不登入、不建立 profiles。
 * 已驗證的信箱回傳 email_taken；未驗證的信箱刪掉舊帳號後重建（design.md「用 service role 函式查信箱狀態，
 * 決定 email_taken 或取代未驗證帳號」）。
 */
export async function signUp(deps: ApiDeps, input: SignupRequest): Promise<void> {
  await requireCaptcha(deps, input.captchaToken, captchaActions.signup);
  const email = input.email.trim();
  const current = await emailStatus(deps, email);
  if (current.status === 'verified') throw new EndpointError('email_taken');
  if (current.status === 'unverified' && current.user_id) {
    // 未驗證的帳號不會有 profiles；有的話不刪（改版前的舊資料），當作已註冊
    if (await hasProfile(deps.admin, current.user_id)) throw new EndpointError('email_taken');
    const { error } = await deps.admin.auth.admin.deleteUser(current.user_id);
    if (error) throw error;
  }
  await deps.mail.signUp(
    { email, password: input.password, nickname: input.nickname.trim() },
    deps.clientIp,
    deps.requestOrigin,
  );
}

/** 重寄驗證信（FR-AUTH-03）：只寄給未驗證的帳號；回應一律相同 */
export async function resendSignup(
  deps: ApiDeps,
  email: string,
  captchaToken: string | undefined,
): Promise<void> {
  await requireCaptcha(deps, captchaToken, captchaActions.resendSignup);
  const current = await emailStatus(deps, email.trim());
  if (current.status !== 'unverified') return;
  await deps.mail.resendSignup(email.trim(), deps.clientIp, deps.requestOrigin);
}

/**
 * 驗證信箱並登入（FR-AUTH-03、13、AC-AUTH-06）：驗證連結過期或用過回傳 verification_link_invalid
 * （design.md「信箱驗證連結指向前端，由 API 驗證並登入」）。
 */
export async function verifyEmail(deps: ApiDeps, tokenHash: string): Promise<SignedIn> {
  const { data, error } = await createAuthClient(deps).auth.verifyOtp({
    token_hash: tokenHash,
    type: 'email',
  });
  if (error?.status === 429) throw new EndpointError('rate_limited');
  if (error || !data.user || !data.session) throw new EndpointError('verification_link_invalid');
  return {
    user: await currentUserOf(deps, data.user),
    session: data.session,
  };
}

/**
 * 登入（FR-AUTH-06、NFR-AUTH-02、03）：Email 或密碼錯誤都回傳 invalid_credentials；
 * 連續 5 次失敗後 15 分鐘內一律回傳 account_locked，即使密碼正確。
 * 信箱未驗證的帳號用正確密碼登入回傳 email_not_verified，不計入失敗次數
 * （design.md「未驗證信箱登入回傳 email_not_verified」）。
 */
export async function logIn(
  deps: ApiDeps,
  { email, password, captchaToken }: LoginRequest,
): Promise<SignedIn> {
  await requireCaptcha(deps, captchaToken, captchaActions.login);
  const hash = await emailHash(email);
  const { data: lockedUntil, error: lockError } = await deps.admin.rpc('login_locked_until', {
    p_email_hash: hash,
  });
  if (lockError) throw lockError;
  if (lockedUntil) throw new EndpointError('account_locked');

  const { data, error } = await createAuthClient(deps).auth.signInWithPassword({ email, password });
  if (error || !data.session || !data.user) {
    // Supabase Auth 依 IP 的頻率限制：不是密碼錯，不計入鎖定次數（2026-12-05 實測回傳 429 over_request_rate_limit）
    if (error?.status === 429) throw new EndpointError('rate_limited');
    // Supabase Auth 確認密碼正確後，才回報信箱未驗證
    if (error?.code === 'email_not_confirmed') throw new EndpointError('email_not_verified');
    if (error && error.status !== undefined && error.status >= 500) throw error;
    const { error: recordError } = await deps.admin.rpc('record_login_failure', {
      p_email_hash: hash,
    });
    if (recordError) throw recordError;
    throw new EndpointError('invalid_credentials');
  }

  const { error: clearError } = await deps.admin.rpc('clear_login_failures', {
    p_email_hash: hash,
  });
  if (clearError) throw clearError;
  return {
    user: await currentUserOf(deps, data.user),
    session: data.session,
  };
}

/**
 * 登出時 Supabase Auth 回報 session 已經不存在：401、404，或改密碼後撤銷 session 時的
 * 400 AuthSessionMissingError（2026-12-08 實測）。這些都當作已登出，其他錯誤照常回報。
 */
export function isAlreadySignedOut(error: AuthError | null): boolean {
  if (!error) return false;
  return error.name === 'AuthSessionMissingError' || error.status === 401 || error.status === 404;
}

/** 登出（FR-AUTH-08）：撤銷這個 session 的 refresh token；session 已經失效時當作已登出 */
export async function logOut(deps: ApiDeps, session: SessionInfo): Promise<void> {
  const { error } = await deps.admin.auth.admin.signOut(session.accessToken, 'local');
  if (error && !isAlreadySignedOut(error)) throw error;
}

/**
 * 忘記密碼（FR-AUTH-09、NFR-AUTH-02、AC-AUTH-11、16）：已註冊與未註冊的 Email 回應相同，只有已註冊者收到信。
 * 兩次申請須間隔 60 秒，對任何 Email 都一樣計算，所以 rate_limited 不透露帳號是否存在
 * （design.md「忘記密碼用 Supabase 的 recovery OTP，次數與間隔在 API 計數」）。
 */
export async function requestPasswordResetCode(
  deps: ApiDeps,
  email: string,
  captchaToken: string | undefined,
): Promise<void> {
  await requireCaptcha(deps, captchaToken, captchaActions.forgotPassword);
  const { data: allowed, error } = await deps.admin.rpc('request_password_reset_code', {
    p_email_hash: await emailHash(email),
  });
  if (error) throw error;
  if (!allowed) throw new EndpointError('rate_limited');
  try {
    await deps.mail.sendPasswordResetCode(email.trim(), deps.clientIp);
  } catch (mailError) {
    console.error('password reset code request failed', mailError);
  }
}

/**
 * 驗證 6 位數驗證碼（FR-AUTH-09、AC-AUTH-12、15）：過期、已用過或已輸錯 3 次回傳 code_expired；
 * 輸錯回傳 code_invalid 與剩餘次數。正確時回傳可用來設定新密碼的 access token
 * （design.md「驗證碼正確後以短效 Cookie 授權設定新密碼」）。
 */
export async function verifyResetCode(
  deps: ApiDeps,
  { email, code }: VerifyResetCodeRequest,
): Promise<string> {
  const hash = await emailHash(email);
  // 先原子地扣一次機會再驗證，同時送出多個請求也最多驗證 3 次（AC-AUTH-12）
  const { data: remaining, error } = await deps.admin.rpc('claim_password_reset_attempt', {
    p_email_hash: hash,
  });
  if (error) throw error;
  if (typeof remaining !== 'number') throw new EndpointError('code_expired');

  const { data, error: verifyError } = await createAuthClient(deps).auth.verifyOtp({
    email: email.trim(),
    token: code,
    type: 'recovery',
  });
  if (verifyError?.status === 429) throw new EndpointError('rate_limited');
  if (verifyError || !data.session) {
    if (remaining <= 0) throw new EndpointError('code_expired');
    throw new EndpointError('code_invalid', { remainingAttempts: remaining });
  }

  const { error: consumeError } = await deps.admin.rpc('consume_password_reset_code', {
    p_email_hash: hash,
  });
  if (consumeError) throw consumeError;
  return data.session.access_token;
}

/**
 * 設定新密碼（FR-AUTH-09、AC-AUTH-13）：用驗證碼換到的 access token 修改密碼，
 * 成功後撤銷這個帳號的所有 session，舊裝置要用新密碼重新登入。token 無效時回傳 code_expired。
 */
export async function resetPassword(
  deps: ApiDeps,
  resetToken: string | undefined,
  password: string,
): Promise<void> {
  if (!resetToken) throw new EndpointError('code_expired');
  const { data, error } = await deps.admin.auth.getUser(resetToken);
  if (error || !data.user) throw new EndpointError('code_expired');

  const { error: updateError } = await deps.admin.auth.admin.updateUserById(data.user.id, {
    password,
  });
  if (updateError) {
    if (updateError.code === 'weak_password') throw new EndpointError('invalid_request');
    throw updateError;
  }
  // 改密碼時 Supabase Auth 已撤銷這個使用者的 session，signOut 會回報 session 已不存在
  const { error: signOutError } = await deps.admin.auth.admin.signOut(resetToken, 'global');
  if (signOutError && !isAlreadySignedOut(signOutError)) throw signOutError;

  // FR-AUTH-10：重設成功後發帳號安全通知；失敗不影響回應（notifyAccountSecurity 內部處理）
  await notifyAccountSecurity(deps, {
    userId: data.user.id,
    email: data.user.email ?? '',
    kind: 'password_changed',
    deviceLabel: deviceLabelOf(deps.userAgent),
  });
}

/**
 * 修改密碼（FR-ACC-01、NFR-ACC-01、02、AC-ACC-01、02）：確認目前密碼，成功後登出其他裝置。
 * Supabase Auth 改密碼時會撤銷這個使用者全部的 session（2026-12-05 實測），所以用新密碼再登入一次，
 * 回傳新的 session 給路由寫回 Cookie，讓目前這個裝置維持登入。
 */
export async function changePassword(
  deps: ApiDeps,
  session: SessionInfo,
  { currentPassword, newPassword }: ChangePasswordRequest,
): Promise<Session | null> {
  if (!(await verifyPassword(deps, session.email, currentPassword))) {
    throw new EndpointError('invalid_password');
  }
  // 先登出其他 session：改密碼後 Supabase Auth 會撤銷這個使用者的 session，之後就拿不到「其他」的範圍
  const { error: signOutError } = await deps.admin.auth.admin.signOut(
    session.accessToken,
    'others',
  );
  if (signOutError) throw signOutError;
  const { error } = await deps.admin.auth.admin.updateUserById(session.userId, {
    password: newPassword,
  });
  if (error) {
    if (error.code === 'weak_password' || error.code === 'same_password') {
      throw new EndpointError('invalid_request');
    }
    throw error;
  }

  // FR-ACC-01、AC-NOTI-12：密碼已改好，發帳號安全通知；失敗不影響回應
  await notifyAccountSecurity(deps, {
    userId: session.userId,
    email: session.email,
    kind: 'password_changed',
    deviceLabel: deviceLabelOf(deps.userAgent),
  });

  // 密碼已經改好、全部 session 都已撤銷；重新登入失敗（例如 429）時不回報錯誤，否則使用者會以為密碼沒改。
  // 回傳 null 讓路由清掉 Cookie，目前裝置改用新密碼重新登入。
  const { data, error: signInError } = await createAuthClient(deps).auth.signInWithPassword({
    email: session.email,
    password: newPassword,
  });
  if (signInError || !data.session) {
    console.error('sign-in after password change failed', signInError?.code ?? 'no session');
    return null;
  }
  return data.session;
}
