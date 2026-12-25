// 個人存取金鑰的最近呼叫紀錄（#251）。只記時間、方法、路徑、狀態碼與遮蔽後的來源；
// 不記金鑰、查詢參數、請求內容與回應內容。每把金鑰只留最近 100 筆（資料庫函式負責）。
import type { SupabaseClient } from '@supabase/supabase-js';

import type { AccessKeyLog } from '../../../../src/types/api/accessKeys.ts';
import { EndpointError } from '../../_shared/errors.ts';

interface LogRow {
  at: string;
  method: string;
  path: string;
  status: number;
  ip_hint: string | null;
}

/**
 * 只留能辨認「是不是自己的網路」的部分：IPv4 最後一段、IPv6 後半段不留。
 * 看不懂的格式不記（回傳 null），避免把任意字串寫進資料庫。
 */
export function maskIp(ip: string | undefined): string | null {
  if (!ip) return null;
  const v4 = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.\d{1,3}$/);
  if (v4) return `${v4[1]}.${v4[2]}.${v4[3]}.x`;
  if (/^[0-9a-f:]+$/i.test(ip) && ip.includes(':')) {
    const groups = ip.split(':').filter((group) => group !== '');
    return `${groups.slice(0, 3).join(':')}::x`;
  }
  return null;
}

interface CallInfo {
  keyId: string;
  userId: string;
  method: string;
  /** 不含查詢參數；會去掉 /api/v1 前綴 */
  path: string;
  status: number;
  clientIp: string | undefined;
}

type WaitUntil = { EdgeRuntime?: { waitUntil?: (promise: Promise<unknown>) => void } };

/**
 * 記一筆呼叫。不等寫入完成、失敗也只記錄訊息，所以不會拖慢請求，也不會讓請求失敗；
 * 在 Edge Function 裡交給 waitUntil，回應送出後還能把寫入做完。
 */
export function recordAccessKeyCall(admin: SupabaseClient, call: CallInfo): void {
  const task = Promise.resolve(
    admin.rpc('record_access_key_call', {
      p_key_id: call.keyId,
      p_user_id: call.userId,
      p_method: call.method,
      p_path: call.path.replace(/^\/api\/v1/, '').slice(0, 200),
      p_status: call.status,
      p_ip_hint: maskIp(call.clientIp),
    }),
  ).then(
    ({ error }) => {
      if (error) console.error('record access key call failed', error.message);
    },
    (error: unknown) => {
      console.error('record access key call failed', error instanceof Error ? error.message : '');
    },
  );
  (globalThis as WaitUntil).EdgeRuntime?.waitUntil?.(task);
}

/** 本人這把金鑰最近的呼叫，最新的在前；不是本人的金鑰（RLS 看不到）視同不存在 */
export async function listAccessKeyLogs(
  db: SupabaseClient,
  keyId: string,
): Promise<AccessKeyLog[]> {
  const { data: key, error: keyError } = await db
    .from('access_keys')
    .select('id')
    .eq('id', keyId)
    .maybeSingle();
  if (keyError) throw keyError;
  if (!key) throw new EndpointError('not_found');

  const { data, error } = await db
    .from('access_key_logs')
    .select('at, method, path, status, ip_hint')
    .eq('key_id', keyId)
    .order('id', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data as LogRow[]).map((row) => ({
    at: Date.parse(row.at),
    method: row.method,
    path: row.path,
    status: row.status,
    ipHint: row.ip_hint,
  }));
}
