import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';

import { badgeListResponseSchema } from '../../../../src/types/api/notifications.ts';
import { listBadges } from './badges.ts';

const badge = (id: string, rule: unknown) => ({
  id,
  name: '跑步 100 公里',
  description: '累計跑步 100 公里',
  icon_url: '/badges/run-100.svg',
  category: 'count',
  rule,
});

// 只做出 listBadges 用到的查詢鏈
function fakeDb(badges: unknown[], mine: unknown[]) {
  return {
    from: (table: string) => {
      const builder = {
        select: () => builder,
        eq: () => builder,
        order: () => builder,
        ilike: () => builder,
        returns: async () => ({ data: table === 'badges' ? badges : mine, error: null }),
      };
      return builder;
    },
  } as unknown as SupabaseClient;
}

const ID = '11111111-1111-4111-8111-111111111111';

describe('listBadges', () => {
  it('AC-BADGE-04 累計 98 公里的距離徽章回傳進度、目標與單位', async () => {
    const db = fakeDb(
      [badge(ID, { metric: 'distance', threshold: 100, activityType: 'run' })],
      [{ badge_id: ID, progress: 98, granted_at: null, revoked_at: null }],
    );
    const result = await listBadges(db, 'user-1');

    expect(badgeListResponseSchema.parse(result).items[0]).toMatchObject({
      progress: 98,
      target: 100,
      unit: 'km',
      earnedAt: null,
    });
  });

  it('還沒判斷過時進度是 null；規則格式不對時沒有目標與單位', async () => {
    const result = await listBadges(fakeDb([badge(ID, {})], []), 'user-1');

    expect(result.items[0]).toMatchObject({ progress: null, target: null, unit: null });
  });
});
