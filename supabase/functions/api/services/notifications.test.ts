// 通知列表的觸發者造型（好友催促）：只有好友催促通知才去資料庫查，其他通知 fromLook 是 null。
import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import { listNotifications } from './notifications.ts';

const LOOK = { colorId: 'sky', faceId: null, hatId: null, accessoryId: null };

function row(id: string, type: string) {
  return {
    id,
    type,
    title: '標題',
    body: '內文',
    link: null,
    created_at: '2026-12-24T01:00:00.000Z',
    read_at: null,
  };
}

function fakeDb(rows: unknown[], looks: Record<string, unknown>) {
  const rpc = vi.fn(async () => ({ data: looks, error: null }));
  const query: Record<string, unknown> = {};
  for (const name of ['select', 'contains', 'gte', 'or', 'order', 'limit', 'is']) {
    query[name] = () => query;
  }
  query.returns = async () => ({ data: rows, error: null });
  // 未讀數那條查詢直接 await 這個物件
  query.then = (resolve: (value: unknown) => void) => resolve({ count: 1, error: null });
  const db = { from: () => query, rpc } as unknown as SupabaseClient;
  return { db, rpc };
}

describe('listNotifications 的觸發者造型', () => {
  it('好友催促通知帶上對方的造型，其他通知是 null', async () => {
    const { db, rpc } = fakeDb([row('a', 'friend_nudge'), row('b', 'badge_earned')], { a: LOOK });

    const result = await listNotifications(db, { limit: 20 });

    expect(rpc).toHaveBeenCalledWith('notification_sender_looks', { p_notification_ids: ['a'] });
    expect(result.items.map((item) => item.fromLook)).toEqual([LOOK, null]);
  });

  it('沒有好友催促通知時不呼叫資料庫函式', async () => {
    const { db, rpc } = fakeDb([row('b', 'badge_earned')], {});

    const result = await listNotifications(db, { limit: 20 });

    expect(rpc).not.toHaveBeenCalled();
    expect(result.items[0].fromLook).toBeNull();
  });
});
