// 通知中心：列表、未讀數、標為已讀（FR-NOTI-01..03）。以使用者 token 查詢，RLS 只允許改 read_at。
import type { SupabaseClient } from '@supabase/supabase-js';

import { sha256Hex } from '../../_shared/emailDispatch.ts';
import { EndpointError } from '../../_shared/errors.ts';
import { NOTIFICATION_RETENTION_DAYS } from '../../_shared/notify.ts';
import type {
  NotificationListQuery,
  NotificationListResponse,
  UnsubscribeResponse,
} from '../../../../src/types/api/notifications.ts';
import type { NotificationType } from '../../../../src/types/enums.ts';
import { decodeCursor, encodeCursor, toEpochMs, toEpochMsOrNull } from './convert.ts';

type NotificationLook = NonNullable<NotificationListResponse['items'][number]['fromLook']>;

interface NotificationRow {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string | null;
  created_at: string;
  read_at: string | null;
}

/** 看得到的範圍：90 天內，且已到排定時間（NFR-NOTI-05、FR-NOTI-05） */
function visibleWindow() {
  const now = Date.now();
  return {
    since: new Date(now - NOTIFICATION_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString(),
    due: `scheduled_at.is.null,scheduled_at.lte.${new Date(now).toISOString()}`,
  };
}

/** 好友催促通知的觸發者造型（通知 id → 造型）；沒有可查的通知時不呼叫資料庫 */
async function senderLooks(
  db: SupabaseClient,
  ids: string[],
): Promise<Record<string, NotificationLook>> {
  if (ids.length === 0) return {};
  const { data, error } = await db.rpc('notification_sender_looks', { p_notification_ids: ids });
  if (error) throw error;
  return (data ?? {}) as Record<string, NotificationLook>;
}

export async function listNotifications(
  db: SupabaseClient,
  { cursor, limit }: NotificationListQuery,
): Promise<NotificationListResponse> {
  const visible = visibleWindow();
  let query = db
    .from('notifications')
    .select('id, type, title, body, link, created_at, read_at')
    .contains('channels', ['in_app'])
    .gte('created_at', visible.since)
    .or(visible.due)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit + 1);
  if (cursor) {
    const after = decodeCursor(cursor);
    const at = new Date(after.at).toISOString();
    query = query.or(`created_at.lt.${at},and(created_at.eq.${at},id.lt.${after.id})`);
  }
  const unread = db
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .contains('channels', ['in_app'])
    .gte('created_at', visible.since)
    .or(visible.due)
    .is('read_at', null);

  const [list, count] = await Promise.all([query.returns<NotificationRow[]>(), unread]);
  if (list.error) throw list.error;
  if (count.error) throw count.error;

  const rows = list.data.slice(0, limit);
  const looks = await senderLooks(
    db,
    rows.filter((row) => row.type === 'friend_nudge').map((row) => row.id),
  );
  const items = rows.map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    link: row.link,
    createdAt: toEpochMs(row.created_at),
    readAt: toEpochMsOrNull(row.read_at),
    fromLook: looks[row.id] ?? null,
  }));
  const last = items.at(-1);
  return {
    items,
    nextCursor:
      list.data.length > limit && last ? encodeCursor({ at: last.createdAt, id: last.id }) : null,
    unreadCount: count.count ?? 0,
  };
}

export async function markNotificationRead(db: SupabaseClient, id: string): Promise<void> {
  const { data, error } = await db
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', id)
    .is('read_at', null)
    .select('id');
  if (error) throw error;
  if (data.length > 0) return;
  // 已讀過的通知也算成功；查不到才回傳 not_found
  const { count, error: countError } = await db
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('id', id);
  if (countError) throw countError;
  if (!count) throw new EndpointError('not_found');
}

export async function markAllNotificationsRead(db: SupabaseClient): Promise<void> {
  const visible = visibleWindow();
  const { error } = await db
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .gte('created_at', visible.since)
    .or(visible.due)
    .is('read_at', null);
  if (error) throw error;
}

/** 遮罩信箱，只顯示前兩個字與網域，例如 so***@example.com（與前端 maskEmail 相同） */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at <= 0) return email;
  const local = email.slice(0, at);
  const visible = local.length > 2 ? local.slice(0, 2) : local.slice(0, 1);
  return `${visible}***${email.slice(at)}`;
}

/**
 * 一鍵退訂每週摘要信（FR-NOTI-06、NFR-NOTI-04、AC-NOTI-06）。免登入，資料庫只存 token 的雜湊值；
 * 檢查與關閉信箱管道在同一個資料庫函式內完成。無效的 token 不區分原因。
 */
export async function unsubscribeWeeklySummary(
  admin: SupabaseClient,
  token: string,
): Promise<UnsubscribeResponse> {
  const { data, error } = await admin.rpc('unsubscribe_weekly_summary', {
    p_token_hash: await sha256Hex(token),
  });
  if (error) throw error;
  if (typeof data !== 'string') throw new EndpointError('unsubscribe_link_invalid');
  return { email: maskEmail(data) };
}
