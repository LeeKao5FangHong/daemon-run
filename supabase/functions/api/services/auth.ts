// 註冊、登入、重設密碼、修改密碼與 Email（FR-AUTH-01..09、FR-ACC-01、02、NFR-AUTH-02、03）。
// 前端不直接接觸 Supabase Auth；登入結果由路由寫進 HttpOnly Cookie。
import type { Session, User } from '@supabase/supabase-js';

import { EndpointError } from '../../_shared/errors.ts';
import type {
  ChangeEmailRequest,
  ChangePasswordRequest,
  CurrentUser,
  LoginRequest,
  ResetPasswordRequest,
  SignupRequest,
} from '../../../../src/types/api/auth.ts';
import { createAuthClient, EmailChangeError, verifyPassword, type ApiDeps } from '../deps.ts';
import type { SessionInfo } from '../session.ts';

export interface SignedIn {
  user: CurrentUser;
  session: Session;
}

export function toCurrentUser(
  user: Pick<User, 'id' | 'email' | 'email_confirmed_at'>,
): CurrentUser {
  return { id: user.id, email: user.email ?? '', emailVerified: Boolean(user.email_confirmed_at) };
}

/** 鎖定以 Email 計算：小寫後取 SHA-256，不存明文 */
export async function emailHash(email: string): Promise<string> {
  const bytes = new TextEncoder().encode(email.trim().toLowerCase());
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * 註冊並登入（FR-AUTH-01、02、04、AC-AUTH-05）：建立帳號與 profiles，回傳 session。
 * profiles 建立失敗時刪除剛建立的帳號，不留下沒有個人資料的帳號。
 */
export async function signUp(deps: ApiDeps, input: SignupRequest): Promise<SignedIn> {
  const { data: validTimezone, error: timezoneError } = await deps.admin.rpc('is_valid_timezone', {
    tz: input.timezone,
  });
  if (timezoneError) throw timezoneError;
  if (!validTimezone) throw new EndpointError('invalid_request');

  const { data, error } = await createAuthClient(deps).auth.signUp({
    email: input.email,
    password: input.password,
  });
  if (error) {
    if (error.status === 429) throw new EndpointError('rate_limited');
    if (error.code === 'user_already_exists' || error.code === 'email_exists') {
      throw new EndpointError('email_taken');
    }
    if (error.code === 'weak_password' || error.code === 'validation_failed') {
      throw new EndpointError('invalid_request');
    }
    throw error;
  }
  // 專案開啟 Email 驗證時 signUp 不回傳 session；dev 專案已關閉（見 design.md Open Questions「Email 驗證信」）
  if (!data.user || !data.session) throw new Error('signUp did not return a session');
  // 關閉驗證時，已存在的 Email 也可能回傳一個沒有 identities 的假使用者
  if (data.user.identities?.length === 0) throw new EndpointError('email_taken');

  const { error: profileError } = await deps.admin.from('profiles').insert({
    id: data.user.id,
    nickname: input.nickname,
    weight_kg: input.weightKg,
    timezone: input.timezone,
  });
  if (profileError) {
    await deps.admin.auth.admin.deleteUser(data.user.id);
    throw profileError;
  }
  return { user: toCurrentUser(data.user), session: data.session };
}

/**
 * 登入（FR-AUTH-06、NFR-AUTH-02、03）：Email 或密碼錯誤都回傳 invalid_credentials；
 * 連續 5 次失敗後 15 分鐘內一律回傳 account_locked，即使密碼正確。
 */
export async function logIn(deps: ApiDeps, { email, password }: LoginRequest): Promise<SignedIn> {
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
  return { user: toCurrentUser(data.user), session: data.session };
}

/** 登出（FR-AUTH-08）：撤銷這個 session 的 refresh token */
export async function logOut(deps: ApiDeps, session: SessionInfo): Promise<void> {
  const { error } = await deps.admin.auth.admin.signOut(session.accessToken, 'local');
  // session 已經失效時當作已登出
  if (error && error.status !== 401 && error.status !== 404) throw error;
}

/** 忘記密碼（FR-AUTH-09、NFR-AUTH-02）：只有存在的 Email 會收到信；回應一律相同 */
export async function requestPasswordReset(deps: ApiDeps, email: string): Promise<void> {
  try {
    await deps.mail.sendPasswordReset(email.trim(), deps.clientIp);
  } catch (error) {
    console.error('password reset request failed', error);
  }
}

/**
 * 重設密碼（FR-AUTH-09、AC-AUTH-12、13）：token 過期或用過回傳 reset_link_invalid。
 * 成功後撤銷這個帳號的所有 session，舊裝置要用新密碼重新登入。
 */
export async function resetPassword(
  deps: ApiDeps,
  { tokenHash, password }: ResetPasswordRequest,
): Promise<void> {
  const { data, error } = await createAuthClient(deps).auth.verifyOtp({
    token_hash: tokenHash,
    type: 'recovery',
  });
  if (error || !data.user || !data.session) throw new EndpointError('reset_link_invalid');

  const { error: updateError } = await deps.admin.auth.admin.updateUserById(data.user.id, {
    password,
  });
  if (updateError) {
    if (updateError.code === 'weak_password') throw new EndpointError('invalid_request');
    throw updateError;
  }
  await deps.admin.auth.admin.signOut(data.session.access_token, 'global');
}

/**
 * 修改密碼（FR-ACC-02、NFR-ACC-02、AC-ACC-01、03）：確認目前密碼，成功後登出其他裝置。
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

/** 修改 Email（FR-ACC-01、AC-ACC-02）：確認密碼後交給 Supabase Auth 的確認流程，確認前仍用舊 Email */
export async function changeEmail(
  deps: ApiDeps,
  session: SessionInfo,
  { password, newEmail }: ChangeEmailRequest,
): Promise<void> {
  if (!(await verifyPassword(deps, session.email, password))) {
    throw new EndpointError('invalid_password');
  }
  try {
    await deps.mail.requestEmailChange(session.accessToken, newEmail, deps.clientIp);
  } catch (error) {
    if (error instanceof EmailChangeError && error.code === 'email_exists') {
      throw new EndpointError('email_taken');
    }
    throw error;
  }
}
