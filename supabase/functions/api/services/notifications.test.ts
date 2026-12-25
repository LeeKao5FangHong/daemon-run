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

const CHAIN = ['select', 'contains', 'gte', 'or', 'order', 'limit', 'is'];

// 查詢鏈：每個方法回傳自己；清單那條用 returns() 結束，未讀數那條直接 await（所以是真的 Promise）
function chainable<T extends object>(target: T): T {
  for (const name of CHAIN) (target as Record<string, unknown>)[name] = () => target;
  return target;
}

function fakeDb(rows: unknown[], looks: Record<string, unknown>) {
  const rpc = vi.fn(async () => ({ data: looks, error: null }));
  const listQuery = chainable({ returns: async () => ({ data: rows, error: null }) });
  const unreadQuery = chainable(Promise.resolve({ count: 1, error: null }));
  const db = {
    from: () => ({
      ...listQuery,
      select: (_columns: string, options?: { head?: boolean }) =>
        options?.head ? unreadQuery : listQuery,
    }),
    rpc,
  } as unknown as SupabaseClient;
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
