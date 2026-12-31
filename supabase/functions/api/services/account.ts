// 本人的個人資料、建立角色、通知設定、刪除帳號（FR-AUTH-02、FR-PROF、FR-NOTI-04、05、FR-ACC-02、03）。
// 個人資料與通知設定以使用者 token 讀寫（RLS 限制在本人那一列）；建立角色與刪除帳號要用 service role。
import type { SupabaseClient } from '@supabase/supabase-js';

import { notifyAccountSecurity } from '../../_shared/accountSecurity.ts';
import { EndpointError } from '../../_shared/errors.ts';
import { DEFAULT_QUIET_HOURS, DEFAULT_TYPE_PREFS } from '../../_shared/notify.ts';
import type {
  CreateProfileRequest,
  NotificationPrefs,
  Profile,
  RequestDeletionResponse,
  UpdateProfileRequest,
} from '../../../../src/types/api/account.ts';
import { verifyPassword, type ApiDeps } from '../deps.ts';
import type { SessionInfo } from '../session.ts';
import { recordConsents } from './consents.ts';
import { toEpochMsOrNull } from './convert.ts';
import { hasRecentGoogleAuth } from './googleReauth.ts';
import { resolveGoals, type GoalChangeRows } from './goals.ts';
import { localDateOf } from '../../_shared/time.ts';

/** FR-ACC-02：待刪除期 30 天 */
export const DELETION_GRACE_MS = 30 * 24 * 60 * 60 * 1000;

const PROFILE_COLUMNS =
  'id, nickname, gender, height_cm, weight_kg, timezone, unit_system, default_activity_type, daily_goal_minutes, deletion_requested_at';

interface ProfileRow {
  id: string;
  nickname: string;
  gender: Profile['gender'];
  height_cm: number | string | null;
  weight_kg: number | string;
  timezone: string;
  unit_system: Profile['unitSystem'];
  default_activity_type: Profile['defaultActivityType'];
  daily_goal_minutes: number | null;
  deletion_requested_at: string | null;
}

function toProfile(row: ProfileRow, email: string, changes: GoalChangeRows): Profile {
  return {
    id: row.id,
    email,
    nickname: row.nickname,
    gender: row.gender,
    heightCm: row.height_cm === null ? null : Number(row.height_cm),
    weightKg: Number(row.weight_kg),
    timezone: row.timezone,
    unitSystem: row.unit_system,
    defaultActivityType: row.default_activity_type,
    // profiles 存最後一次儲存的值；回應給目前生效的值與待生效的值（FR-PROF-06..08）
    ...resolveGoals(changes, localDateOf(Date.now(), row.timezone)),
    deletionRequestedAt: toEpochMsOrNull(row.deletion_requested_at),
  };
}

/** 本人的每日、每週目標變更紀錄（RLS 只讀得到自己的） */
async function loadGoalChanges(session: SessionInfo): Promise<GoalChangeRows> {
  const [daily, weekly] = await Promise.all([
    session.db
      .from('daily_goal_changes')
      .select('daily_goal_minutes, effective_from')
      .eq('user_id', session.userId)
      .returns<{ daily_goal_minutes: number | null; effective_from: string }[]>(),
    session.db
      .from('weekly_goal_changes')
      .select('weekly_goal_count, effective_week_start')
      .eq('user_id', session.userId)
      .returns<{ weekly_goal_count: number; effective_week_start: string }[]>(),
  ]);
  if (daily.error) throw daily.error;
  if (weekly.error) throw weekly.error;
  return {
    daily: daily.data.map((row) => ({
      minutes: row.daily_goal_minutes,
      effectiveFrom: row.effective_from,
    })),
    weekly: weekly.data.map((row) => ({
      count: row.weekly_goal_count,
      effectiveFrom: row.effective_week_start,
    })),
  };
}

/** 讀個人資料；還沒建立角色時回傳 profile_required（design.md「未建立角色時，需要個人資料的端點回傳 profile_required」） */
export async function getProfile(session: SessionInfo): Promise<Profile> {
  const { data, error } = await session.db
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', session.userId)
    .maybeSingle<ProfileRow>();
  if (error) throw error;
  if (!data) throw new EndpointError('profile_required');
  return toProfile(data, session.email, await loadGoalChanges(session));
}

/** 這個使用者是否已建立角色（目前使用者回應的 hasProfile） */
export async function hasProfile(admin: SupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await admin.from('profiles').select('id').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data !== null;
}

/** 帳號有沒有密碼、有沒有連 Google；查不到帳號時兩者皆無（auth_sign_in_methods 不回傳列） */
export async function signInMethods(
  deps: Pick<ApiDeps, 'admin'>,
  userId: string,
): Promise<{ hasPassword: boolean; googleLinked: boolean }> {
  const { data, error } = await deps.admin.rpc('auth_sign_in_methods', { p_user_id: userId });
  if (error) throw error;
  const row = (data as { has_password: boolean; google_linked: boolean }[] | null)?.[0];
  return { hasPassword: row?.has_password ?? false, googleLinked: row?.google_linked ?? false };
}

/**
 * 建立角色（FR-AUTH-02、05、13、AC-AUTH-04、14）：信箱已驗證才能建立，暱稱沿用註冊第一步存在
 * user metadata 的值。前端角色沒有 profiles 的 insert 權限，所以用 service role 寫入
 * （design.md「建立角色由 API 以 service role 寫入，前端角色不能直接新增 profiles」）。
 * 有帶 consents 時先記錄同意再建立（FR-AUTH-23）：版本過期就不建立；建立失敗重送時同意紀錄不會重複。
 */
export async function createProfile(
  deps: ApiDeps,
  session: SessionInfo,
  input: CreateProfileRequest,
): Promise<Profile> {
  if (!session.emailVerified) throw new EndpointError('email_not_verified');

  const { data: validTimezone, error: timezoneError } = await deps.admin.rpc('is_valid_timezone', {
    tz: input.timezone,
  });
  if (timezoneError) throw timezoneError;
  if (!validTimezone) throw new EndpointError('invalid_request');

  const { data: userData, error: userError } = await deps.admin.auth.admin.getUserById(
    session.userId,
  );
  if (userError) throw userError;
  const nickname = userData.user.user_metadata?.nickname;
  if (typeof nickname !== 'string' || nickname.trim() === '') {
    throw new EndpointError('invalid_request');
  }

  if (input.consents?.length) await recordConsents(deps.admin, session.userId, input.consents);

  const { error } = await deps.admin.from('profiles').insert({
    id: session.userId,
    nickname: nickname.trim(),
    gender: input.gender,
    height_cm: input.heightCm,
    weight_kg: input.weightKg,
    timezone: input.timezone,
  });
  // 23505：已經建立過
  if (error?.code === '23505') throw new EndpointError('conflict');
  if (error?.code === '23514') throw new EndpointError('invalid_request');
  if (error) throw error;
  return getProfile(session);
}

const PROFILE_FIELD_COLUMNS: Record<keyof UpdateProfileRequest, string> = {
  nickname: 'nickname',
  gender: 'gender',
  heightCm: 'height_cm',
  weightKg: 'weight_kg',
  timezone: 'timezone',
  unitSystem: 'unit_system',
  defaultActivityType: 'default_activity_type',
  dailyGoalMinutes: 'daily_goal_minutes',
  weeklyGoalCount: 'weekly_goal_count',
};

/**
 * 修改個人資料（FR-PROF-01、03..06）。改體重不會改舊紀錄的熱量：快照保留當時的體重（FR-PROF-02）。
 * 每日目標傳 null 表示取消（FR-PROF-06）；每週目標 1–7（FR-PROF-07）。目標的生效日由 profiles 的觸發器
 * 寫入變更紀錄（第一次立即、之後下一個週期），回應給目前生效與待生效的值（FR-PROF-08）。
 */
export async function updateProfile(
  session: SessionInfo,
  changes: UpdateProfileRequest,
): Promise<Profile> {
  const update = Object.fromEntries(
    Object.entries(changes).map(([field, value]) => [
      PROFILE_FIELD_COLUMNS[field as keyof UpdateProfileRequest],
      value,
    ]),
  );
  if (Object.keys(update).length === 0) return getProfile(session);

  const { data, error } = await session.db
    .from('profiles')
    .update(update)
    .eq('id', session.userId)
    .select(PROFILE_COLUMNS)
    .maybeSingle<ProfileRow>();
  // 23514：check 限制（例如不是 IANA 時區名稱）
  if (error?.code === '23514') throw new EndpointError('invalid_request');
  if (error) throw error;
  if (!data) throw new EndpointError('profile_required');
  return toProfile(data, session.email, await loadGoalChanges(session));
}

/**
 * 申請刪除帳號（FR-ACC-02、AC-ACC-03）：確認密碼後進入 30 天待刪除期，登出這個使用者所有 session，
 * 並發帳號安全通知（#40）。期滿後的永久刪除排程不在這裡。
 */
export async function requestAccountDeletion(
  deps: ApiDeps,
  session: SessionInfo,
  password: string | undefined,
): Promise<RequestDeletionResponse> {
  const { hasPassword } = await signInMethods(deps, session.userId);
  if (hasPassword) {
    if (!password || !(await verifyPassword(deps, session.email, password))) {
      throw new EndpointError('invalid_password');
    }
  } else if (!hasRecentGoogleAuth(session.accessToken)) {
    // 沒有密碼的帳號：5 分鐘內剛用 Google 登入確認過才能刪除（FR-ACC-14）
    throw new EndpointError('reauth_required');
  }

  const requestedAt = Date.now();
  const { data: updated, error } = await deps.admin
    .from('profiles')
    .update({ deletion_requested_at: new Date(requestedAt).toISOString() })
    .eq('id', session.userId)
    .select('id');
  if (error) throw error;
  if (updated.length === 0) throw new EndpointError('profile_required');

  // 登出所有裝置（全域撤銷 refresh token 與 session）
  const { error: signOutError } = await deps.admin.auth.admin.signOut(
    session.accessToken,
    'global',
  );
  if (signOutError) throw signOutError;

  const deletionScheduledAt = requestedAt + DELETION_GRACE_MS;
  // 待刪除期間登入後仍可在 App 內取消，所以 App 內與信箱都發；失敗不影響回應
  await notifyAccountSecurity(deps, {
    userId: session.userId,
    email: session.email,
    kind: 'deletion_requested',
    at: requestedAt,
    deletionScheduledAt,
  });

  return { deletionRequestedAt: requestedAt, deletionScheduledAt };
}

/** 取消刪除（FR-ACC-03、AC-ACC-04）：呼叫只更新 auth.uid() 那一列的 Postgres function */
export async function cancelAccountDeletion(db: SupabaseClient): Promise<{ cancelled: boolean }> {
  const { data, error } = await db.rpc('cancel_account_deletion');
  if (error) throw error;
  return data as { cancelled: boolean };
}

// ---------- 通知設定 ----------

/** FR-NOTI-04：帳號安全通知固定開啟，App 內與 Email 都寄 */
const ACCOUNT_SECURITY_PREF = { enabled: true, channels: ['in_app', 'email'] } as const;
// 購買鹹酥雞通知不可關（FR-NOTI-12）：在入帳時寫入，不看這份設定；存與讀都固定為開
const GEM_PURCHASE_PREF = { enabled: true, channels: ['in_app'] } as const;

// 不可關的類型：讀取與儲存時一律蓋成開啟
const lockedTypePrefs = () => ({
  account_security: { ...ACCOUNT_SECURITY_PREF, channels: [...ACCOUNT_SECURITY_PREF.channels] },
  gem_purchase: { ...GEM_PURCHASE_PREF, channels: [...GEM_PURCHASE_PREF.channels] },
});

interface NotificationPrefsRow {
  type_prefs: NotificationPrefs['typePrefs'];
  quiet_start: string | null;
  quiet_end: string | null;
  workout_reminders: NotificationPrefs['workoutReminders'];
}

/** time 欄位回傳 HH:mm:ss，API 用 HH:mm */
function toHourMinute(value: string | null): string | null {
  return value === null ? null : value.slice(0, 5);
}

/** 沒存過的類型用預設值（AC-NOTI-13：每週摘要只有 App 內） */
function defaultTypePrefs(): NotificationPrefs['typePrefs'] {
  return Object.fromEntries(
    Object.entries(DEFAULT_TYPE_PREFS).map(([type, pref]) => [
      type,
      { enabled: pref.enabled, channels: [...pref.channels] },
    ]),
  );
}

function toPrefs(row: NotificationPrefsRow | null): NotificationPrefs {
  return {
    typePrefs: {
      ...defaultTypePrefs(),
      ...row?.type_prefs,
      ...lockedTypePrefs(),
    },
    // 沒有存過設定時用預設值；存過且為 null 表示沒有勿擾時段
    ...(row
      ? { quietStart: toHourMinute(row.quiet_start), quietEnd: toHourMinute(row.quiet_end) }
      : DEFAULT_QUIET_HOURS),
    workoutReminders: row?.workout_reminders ?? [],
  };
}

export async function getNotificationPrefs(session: SessionInfo): Promise<NotificationPrefs> {
  const { data, error } = await session.db
    .from('notification_prefs')
    .select('type_prefs, quiet_start, quiet_end, workout_reminders')
    .eq('user_id', session.userId)
    .maybeSingle<NotificationPrefsRow>();
  if (error) throw error;
  return toPrefs(data);
}

/** 儲存通知設定（FR-NOTI-04、05、AC-NOTI-05、18）：帳號安全與購買鹹酥雞通知一律存成開啟 */
export async function saveNotificationPrefs(
  session: SessionInfo,
  prefs: NotificationPrefs,
): Promise<NotificationPrefs> {
  if ((prefs.quietStart === null) !== (prefs.quietEnd === null)) {
    throw new EndpointError('invalid_request');
  }
  const { data, error } = await session.db
    .from('notification_prefs')
    .upsert({
      user_id: session.userId,
      type_prefs: { ...prefs.typePrefs, ...lockedTypePrefs() },
      quiet_start: prefs.quietStart,
      quiet_end: prefs.quietEnd,
      workout_reminders: prefs.workoutReminders,
    })
    .select('type_prefs, quiet_start, quiet_end, workout_reminders')
    .single<NotificationPrefsRow>();
  if (error) throw error;
  return toPrefs(data);
}
