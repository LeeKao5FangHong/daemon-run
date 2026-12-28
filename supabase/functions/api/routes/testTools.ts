// /api/v1/test/*：只給開發、驗證環境手動測試用的工具，正式環境不註冊（沒有設定 ENABLE_TEST_ENDPOINTS=true 時路由不存在）。
import { createRoute, z } from '@hono/zod-openapi';

import type { ApiDeps } from '../deps.ts';
import { createRouter, errorResponses, jsonResponse, noContent, signedIn } from '../openapi.ts';
import {
  clearMyBadges,
  clearTestOutfits,
  applyPendingGoals,
  clearGoalChanges,
  grantTestOutfit,
  grantTestCoins,
  resetSentNudges,
  resetTodayCoinGrants,
} from '../services/testTools.ts';
import { requireSession } from '../session.ts';

const grantedOutfitSchema = z.object({
  granted: z
    .object({
      kind: z.enum(['accessory', 'color']),
      id: z.string(),
      name: z.string(),
    })
    .nullable()
    .describe('送出的物品；已經全部擁有時為 null'),
});

// 「獲得荷包蛋」測試鈕一次給的數量
const TEST_COINS = 100;

export function registerTestToolRoutes(deps: ApiDeps) {
  const router = createRouter();
  const auth = requireSession(deps);

  router.openapi(
    createRoute({
      method: 'delete',
      path: '/test/badges',
      tags: ['測試工具'],
      summary: '清除自己的徽章（只在開發、驗證環境）',
      description:
        '刪掉目前登入者的所有徽章取得紀錄與進度，之後再新增運動紀錄會重新判斷、重新取得。只影響本人，不動別人，也不動通知與發放紀錄。正式環境沒有這支 API。',
      security: signedIn,
      middleware: [auth] as const,
      responses: { 204: noContent, ...errorResponses('unauthorized') },
    }),
    async (c) => {
      await clearMyBadges(deps.admin, c.get('session').userId);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/test/outfit',
      tags: ['測試工具'],
      summary: '隨機獲得一件還沒擁有的服裝或顏色（只在開發、驗證環境）',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: jsonResponse(grantedOutfitSchema, '送出的物品'),
        ...errorResponses('unauthorized'),
      },
    }),
    async (c) =>
      c.json({ granted: await grantTestOutfit(deps.admin, c.get('session').userId) }, 200),
  );

  router.openapi(
    createRoute({
      method: 'delete',
      path: '/test/outfit',
      tags: ['測試工具'],
      summary: '清除所有已擁有的服裝與特殊顏色，造型回到預設（只在開發、驗證環境）',
      security: signedIn,
      middleware: [auth] as const,
      responses: { 204: noContent, ...errorResponses('unauthorized') },
    }),
    async (c) => {
      await clearTestOutfits(deps.admin, c.get('session').userId);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/test/coins',
      tags: ['測試工具'],
      summary: '獲得 100 荷包蛋（只在開發、驗證環境）',
      description: '直接加 100 荷包蛋並記一筆流水（adjust），不經過運動紀錄。',
      security: signedIn,
      middleware: [auth] as const,
      responses: { 204: noContent, ...errorResponses('unauthorized') },
    }),
    async (c) => {
      await grantTestCoins(deps.admin, c.get('session').userId, TEST_COINS);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'delete',
      path: '/test/coin-grants',
      tags: ['測試工具'],
      summary: '重置今天的荷包蛋獎勵領取（只在開發、驗證環境）',
      description: '刪掉今天的發放紀錄，之後新增運動紀錄可以再領一次每日獎勵；餘額不扣回。',
      security: signedIn,
      middleware: [auth] as const,
      responses: { 204: noContent, ...errorResponses('unauthorized') },
    }),
    async (c) => {
      await resetTodayCoinGrants(deps.admin, c.get('session').userId);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'delete',
      path: '/test/goals',
      tags: ['測試工具'],
      summary: '清除目標與生效紀錄（只在開發、驗證環境）',
      description:
        '每日目標回到未設定、每週目標回到預設 1，並刪掉變更紀錄；下次設定算第一次，立即生效。',
      security: signedIn,
      middleware: [auth] as const,
      responses: { 204: noContent, ...errorResponses('unauthorized') },
    }),
    async (c) => {
      await clearGoalChanges(deps.admin, c.get('session').userId);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/test/goals/apply',
      tags: ['測試工具'],
      summary: '讓還沒生效的目標立即生效（只在開發、驗證環境）',
      description:
        '把最後一筆明天、下週一才生效的目標改成今天、本週一生效；沒有待生效的目標就不動。',
      security: signedIn,
      middleware: [auth] as const,
      responses: { 204: noContent, ...errorResponses('unauthorized') },
    }),
    async (c) => {
      await applyPendingGoals(deps.admin, c.get('session').userId);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'delete',
      path: '/test/nudges',
      tags: ['測試工具'],
      summary: '重置催運動次數（只在開發、驗證環境）',
      description: '刪掉本人送出的催運動紀錄，今天可以再催同一位好友。',
      security: signedIn,
      middleware: [auth] as const,
      responses: { 204: noContent, ...errorResponses('unauthorized') },
    }),
    async (c) => {
      await resetSentNudges(deps.admin, c.get('session').userId);
      return c.body(null, 204);
    },
  );

  return router;
}
