// 本人的個人資料、頭像、通知設定、刪除帳號（FR-PROF、FR-NOTI-04、05、FR-ACC-03、04）。
// 個人資料與通知設定以使用者 token 讀寫（RLS 限制在本人那一列）；刪除帳號要用 service role。
import type { SupabaseClient } from '@supabase/supabase-js';

import { EndpointError } from '../../_shared/errors.ts';
import { DEFAULT_QUIET_HOURS } from '../../_shared/notify.ts';
import type {
  NotificationPrefs,
  Profile,
  RequestDeletionResponse,
  UpdateProfileRequest,
} from '../../../../src/types/api/account.ts';
import { verifyPassword, type ApiDeps } from '../deps.ts';
import type { SessionInfo } from '../session.ts';
import { toEpochMsOrNull } from './convert.ts';

/** FR-ACC-03：待刪除期 30 天 */
export const DELETION_GRACE_MS = 30 * 24 * 60 * 60 * 1000;
/** FR-PROF-02：頭像最大 5 MB */
export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const AVATAR_BUCKET = 'avatars';

const PROFILE_COLUMNS =
  'id, nickname, avatar_url, weight_kg, birth_year, timezone, unit_system, default_activity_type, weekly_goal_count, deletion_requested_at';

interface ProfileRow {
  id: string;
  nickname: string;
  avatar_url: string | null;
  weight_kg: number;
  birth_year: number | null;
  timezone: string;
  unit_system: Profile['unitSystem'];
  default_activity_type: Profile['defaultActivityType'];
  weekly_goal_count: number;
  deletion_requested_at: string | null;
}

function toProfile(row: ProfileRow, email: string): Profile {
  return {
    id: row.id,
    email,
    nickname: row.nickname,
    hasAvatar: row.avatar_url !== null,
    weightKg: row.weight_kg,
    birthYear: row.birth_year,
    timezone: row.timezone,
    unitSystem: row.unit_system,
    defaultActivityType: row.default_activity_type,
    weeklyGoalCount: row.weekly_goal_count,
    deletionRequestedAt: toEpochMsOrNull(row.deletion_requested_at),
  };
}

export async function getProfile(session: SessionInfo): Promise<Profile> {
  const { data, error } = await session.db
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', session.userId)
    .maybeSingle<ProfileRow>();
  if (error) throw error;
  if (!data) throw new EndpointError('not_found');
  return toProfile(data, session.email);
}

const PROFILE_FIELD_COLUMNS: Record<keyof UpdateProfileRequest, string> = {
  nickname: 'nickname',
  weightKg: 'weight_kg',
  birthYear: 'birth_year',
  timezone: 'timezone',
  unitSystem: 'unit_system',
  defaultActivityType: 'default_activity_type',
  weeklyGoalCount: 'weekly_goal_count',
};

/** 修改個人資料（FR-PROF-01、03..07）。改體重不會改舊紀錄的熱量：快照保留當時的體重（FR-PROF-03） */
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
  if (!data) throw new EndpointError('not_found');
  return toProfile(data, session.email);
}

const IMAGE_SIGNATURES: { type: 'image/jpeg' | 'image/png'; bytes: number[] }[] = [
  { type: 'image/jpeg', bytes: [0xff, 0xd8, 0xff] },
  { type: 'image/png', bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
];

/** 依檔案開頭的位元組判斷，不信任副檔名與 Content-Type */
function detectImageType(head: Uint8Array): 'image/jpeg' | 'image/png' | null {
  const match = IMAGE_SIGNATURES.find(({ bytes }) => bytes.every((byte, i) => head[i] === byte));
  return match?.type ?? null;
}

function avatarPath(userId: string): string {
  return `${userId}/avatar`;
}

/** 上傳頭像（FR-PROF-02、AC-PROF-02）：只接受 JPG、PNG，最大 5 MB；不符時頭像不變 */
export async function uploadAvatar(session: SessionInfo, file: Blob): Promise<void> {
  if (file.size > MAX_AVATAR_BYTES) throw new EndpointError('file_too_large');
  const content = new Uint8Array(await file.arrayBuffer());
  const contentType = detectImageType(content.subarray(0, 8));
  if (!contentType) throw new EndpointError('invalid_file_type');

  const path = avatarPath(session.userId);
  const { error } = await session.db.storage
    .from(AVATAR_BUCKET)
    .upload(path, content, { contentType, upsert: true });
  if (error) throw error;

  const { error: updateError } = await session.db
    .from('profiles')
    .update({ avatar_url: path })
    .eq('id', session.userId);
  if (updateError) throw updateError;
}

export async function downloadAvatar(session: SessionInfo): Promise<Blob> {
  const { data: profile, error } = await session.db
    .from('profiles')
    .select('avatar_url')
    .eq('id', session.userId)
    .maybeSingle<{ avatar_url: string | null }>();
  if (error) throw error;
  if (!profile?.avatar_url) throw new EndpointError('not_found');

  const { data, error: downloadError } = await session.db.storage
    .from(AVATAR_BUCKET)
    .download(profile.avatar_url);
  if (downloadError || !data) throw new EndpointError('not_found');
  return data;
}

/**
 * 申請刪除帳號（FR-ACC-03、AC-ACC-04）：確認密碼後進入 30 天待刪除期，並登出這個使用者所有 session。
 * 通知信與期滿後的永久刪除排程不在本 change。
 */
export async function requestAccountDeletion(
  deps: ApiDeps,
  session: SessionInfo,
  password: string,
): Promise<RequestDeletionResponse> {
  if (!(await verifyPassword(deps, session.email, password))) {
    throw new EndpointError('invalid_password');
  }

  const requestedAt = Date.now();
  const { data: updated, error } = await deps.admin
    .from('profiles')
    .update({ deletion_requested_at: new Date(requestedAt).toISOString() })
    .eq('id', session.userId)
    .select('id');
  if (error) throw error;
  if (updated.length === 0) throw new EndpointError('not_found');

  // 登出所有裝置（全域撤銷 refresh token 與 session）
  const { error: signOutError } = await deps.admin.auth.admin.signOut(
    session.accessToken,
    'global',
  );
  if (signOutError) throw signOutError;

  return { deletionRequestedAt: requestedAt, deletionScheduledAt: requestedAt + DELETION_GRACE_MS };
}

/** 取消刪除（FR-ACC-04）：呼叫只更新 auth.uid() 那一列的 Postgres function */
export async function cancelAccountDeletion(db: SupabaseClient): Promise<{ cancelled: boolean }> {
  const { data, error } = await db.rpc('cancel_account_deletion');
  if (error) throw error;
  return data as { cancelled: boolean };
}

// ---------- 通知設定 ----------

/** FR-NOTI-04：帳號安全通知固定開啟，App 內與 Email 都寄 */
const ACCOUNT_SECURITY_PREF = { enabled: true, channels: ['in_app', 'email'] } as const;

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

function toPrefs(row: NotificationPrefsRow | null): NotificationPrefs {
  return {
    typePrefs: {
      ...row?.type_prefs,
      account_security: { ...ACCOUNT_SECURITY_PREF, channels: [...ACCOUNT_SECURITY_PREF.channels] },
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

/** 儲存通知設定（FR-NOTI-04、05、AC-NOTI-05）：帳號安全通知一律存成開啟 */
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
      type_prefs: { ...prefs.typePrefs, account_security: ACCOUNT_SECURITY_PREF },
      quiet_start: prefs.quietStart,
      quiet_end: prefs.quietEnd,
      workout_reminders: prefs.workoutReminders,
    })
    .select('type_prefs, quiet_start, quiet_end, workout_reminders')
    .single<NotificationPrefsRow>();
  if (error) throw error;
  return toPrefs(data);
}
