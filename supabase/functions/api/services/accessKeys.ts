// 個人存取金鑰（#247）：建立、列表、撤銷，以及用金鑰驗證請求。
// 金鑰是 `drk_` 加 32 bytes 隨機值（base64url）；資料庫只存 SHA-256，明文只在建立當下回傳一次，
// 也不寫進日誌（這個檔案與路由都不會把金鑰放進錯誤訊息或 console）。
import type { SupabaseClient } from '@supabase/supabase-js';

import {
  ACCESS_KEY_PREFIX,
  MAX_ACCESS_KEYS,
  type AccessKey,
  type AccessKeyScope,
  type CreateAccessKeyRequest,
  type CreateAccessKeyResponse,
} from '../../../../src/types/api/accessKeys.ts';
import { notifyAccountSecurity } from '../../_shared/accountSecurity.ts';
import { EndpointError } from '../../_shared/errors.ts';
import { createAuthClient, verifyPassword, type ApiDeps } from '../deps.ts';
import { deviceLabelOf } from './devices.ts';

/** 列表辨認用的明文長度：固定前綴加 6 個隨機字元（約 36 bits，不足以還原 256 bits 的金鑰） */
const DISPLAY_PREFIX_LENGTH = ACCESS_KEY_PREFIX.length + 6;
const KEY_BYTES = 32;
const KEY_PATTERN = /^drk_[A-Za-z0-9_-]{43}$/;
/** 最後使用時間最多每分鐘寫一次，避免每個請求都多一次寫入 */
const LAST_USED_WRITE_INTERVAL_MS = 60_000;
const DAY_MS = 24 * 60 * 60 * 1000;
/** 代為取得資料庫身分的 token 提早這麼久換新 */
const TOKEN_REFRESH_MARGIN_MS = 5 * 60_000;

interface KeyRow {
  id: string;
  name: string;
  prefix: string;
  created_at: string;
  expires_at: string | null;
  last_used_at: string | null;
  scopes: AccessKeyScope[];
}

const LIST_COLUMNS = 'id, name, prefix, created_at, expires_at, last_used_at, scopes';

function toAccessKey(row: KeyRow): AccessKey {
  return {
    id: row.id,
    name: row.name,
    prefix: row.prefix,
    createdAt: Date.parse(row.created_at),
    expiresAt: row.expires_at === null ? null : Date.parse(row.expires_at),
    lastUsedAt: row.last_used_at === null ? null : Date.parse(row.last_used_at),
    scopes: row.scopes,
  };
}

/** Authorization: Bearer 後面的值是不是個人存取金鑰（以固定前綴和 Supabase 的 JWT 區分） */
export function isAccessKey(token: string): boolean {
  return token.startsWith(ACCESS_KEY_PREFIX);
}

export function newAccessKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(KEY_BYTES));
  const body = btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
  return `${ACCESS_KEY_PREFIX}${body}`;
}

export async function hashAccessKey(key: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function listAccessKeys(db: SupabaseClient): Promise<AccessKey[]> {
  const { data, error } = await db
    .from('access_keys')
    .select(LIST_COLUMNS)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as KeyRow[]).map(toAccessKey);
}

export async function createAccessKey(
  deps: ApiDeps,
  { userId, email }: { userId: string; email: string },
  { name, expiresInDays, password, scopes }: CreateAccessKeyRequest,
): Promise<CreateAccessKeyResponse> {
  // 長期金鑰不會隨登出失效，建立前重新確認密碼，避免借到登入狀態的人留下後門（#247）
  if (!(await verifyPassword(deps, email, password))) throw new EndpointError('invalid_password');

  const { count, error: countError } = await deps.admin
    .from('access_keys')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);
  if (countError) throw countError;
  if ((count ?? 0) >= MAX_ACCESS_KEYS) throw new EndpointError('access_key_limit_reached');

  const key = newAccessKey();
  const { data, error } = await deps.admin
    .from('access_keys')
    .insert({
      user_id: userId,
      name,
      prefix: key.slice(0, DISPLAY_PREFIX_LENGTH),
      key_hash: await hashAccessKey(key),
      expires_at: expiresInDays === null ? null : new Date(Date.now() + expiresInDays * DAY_MS),
      scopes,
    })
    .select(LIST_COLUMNS)
    .single();
  if (error) throw error;
  const item = toAccessKey(data as KeyRow);
  // 金鑰已建立；通知失敗只記錄（notifyAccountSecurity 內處理），不影響建立
  await notifyAccountSecurity(deps, {
    userId,
    email,
    kind: 'access_key_created',
    deviceLabel: deviceLabelOf(deps.userAgent),
    keyName: item.name,
    keyExpiresAt: item.expiresAt,
  });
  return { key, item };
}

/**
 * 撤銷＝刪除這一列，立即生效；不是本人的金鑰（RLS 看不到）視同不存在。
 * 撤銷成功後發帳號安全通知（#252），讓本人發現借到登入狀態的人撤銷了正在用的金鑰；
 * 不存在或不是本人的金鑰不發。
 */
export async function revokeAccessKey(
  deps: ApiDeps,
  { db, userId, email }: { db: SupabaseClient; userId: string; email: string },
  id: string,
): Promise<void> {
  const { data, error } = await db.from('access_keys').delete().eq('id', id).select('id, name');
  if (error) throw error;
  if (data.length === 0) throw new EndpointError('not_found');
  forgetAccessKeyToken(id);
  // 金鑰已撤銷；通知失敗只記錄（notifyAccountSecurity 內處理），不影響撤銷
  await notifyAccountSecurity(deps, {
    userId,
    email,
    kind: 'access_key_revoked',
    deviceLabel: deviceLabelOf(deps.userAgent),
    keyName: (data[0] as { name: string }).name,
  });
}

export interface AccessKeyOwner {
  keyId: string;
  userId: string;
  /** 這把金鑰可讀的範圍（#250） */
  scopes: AccessKeyScope[];
}

/**
 * 以金鑰找出擁有者。格式不對、不存在（含已撤銷）、已過期都回傳 null；
 * 每次請求都查資料庫，所以撤銷與過期立即生效。
 */
export async function findAccessKeyOwner(
  admin: SupabaseClient,
  key: string,
): Promise<AccessKeyOwner | null> {
  if (!KEY_PATTERN.test(key)) return null;
  const { data, error } = await admin
    .from('access_keys')
    .select('id, user_id, expires_at, last_used_at, scopes')
    .eq('key_hash', await hashAccessKey(key))
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as {
    id: string;
    user_id: string;
    expires_at: string | null;
    last_used_at: string | null;
    scopes: AccessKeyScope[];
  };
  const now = Date.now();
  if (row.expires_at !== null && Date.parse(row.expires_at) <= now) {
    forgetAccessKeyToken(row.id);
    return null;
  }
  const lastUsed = row.last_used_at === null ? 0 : Date.parse(row.last_used_at);
  if (now - lastUsed >= LAST_USED_WRITE_INTERVAL_MS) {
    // 記錄失敗不影響這次請求
    const { error: updateError } = await admin
      .from('access_keys')
      .update({ last_used_at: new Date(now).toISOString() })
      .eq('id', row.id);
    if (updateError) console.error('update access key last_used_at failed', updateError.message);
  }
  return { keyId: row.id, userId: row.user_id, scopes: row.scopes };
}

interface IssuedToken {
  accessToken: string;
  email: string;
  emailVerified: boolean;
  expiresAtMs: number;
}

// 同一個 isolate 內重複使用，避免每個請求都向 Supabase Auth 要一次身分
const issuedTokens = new Map<string, IssuedToken>();

export function forgetAccessKeyToken(keyId: string): void {
  issuedTokens.delete(keyId);
}

/**
 * 金鑰不是 Supabase 的 JWT，查詢仍要受 RLS 限制，所以代金鑰擁有者向 Supabase Auth 取得一個短效身分
 * （admin 產生一次性連結、立即兌換）。這個 token 只留在伺服器，不會回傳給呼叫端；
 * 能不能呼叫哪些端點由路由前的「金鑰只能讀」檢查決定（session.ts）。
 */
export async function accessKeyIdentity(
  deps: ApiDeps,
  owner: AccessKeyOwner,
): Promise<IssuedToken | null> {
  const cached = issuedTokens.get(owner.keyId);
  if (cached && cached.expiresAtMs - TOKEN_REFRESH_MARGIN_MS > Date.now()) return cached;

  const { data: userData, error: userError } = await deps.admin.auth.admin.getUserById(
    owner.userId,
  );
  const user = userData?.user;
  if (userError || !user?.email) return null;

  const { data: link, error: linkError } = await deps.admin.auth.admin.generateLink({
    type: 'magiclink',
    email: user.email,
  });
  const tokenHash = link?.properties?.hashed_token;
  if (linkError || !tokenHash) return null;

  const { data, error } = await createAuthClient(deps).auth.verifyOtp({
    token_hash: tokenHash,
    type: 'magiclink',
  });
  if (error || !data.session) return null;

  const issued: IssuedToken = {
    accessToken: data.session.access_token,
    email: user.email,
    emailVerified: Boolean(user.email_confirmed_at),
    expiresAtMs: (data.session.expires_at ?? 0) * 1000,
  };
  issuedTokens.set(owner.keyId, issued);
  return issued;
}
