// /api/v1/trends：週／月／年總量、每週熱量、個人紀錄（FR-TRD-01..06）。
// 以使用者 token 呼叫既有的 Postgres function，函式內只查 auth.uid() 的資料。
import { createRoute } from '@hono/zod-openapi';

import {
  personalRecordsResponseSchema,
  trendSummaryQuerySchema,
  trendSummaryResponseSchema,
  weeklyKcalQuerySchema,
  weeklyKcalResponseSchema,
  type PersonalRecordsResponse,
  type TrendSummaryResponse,
  type WeeklyKcalResponse,
} from '../../../../src/types/api/trends.ts';
import { EndpointError } from '../../_shared/errors.ts';
import type { ApiDeps } from '../deps.ts';
import { createRouter, errorResponses, jsonResponse, signedIn } from '../openapi.ts';
import { hasProfile } from '../services/account.ts';
import { requireSession, type ApiEnv } from '../session.ts';
import type { MiddlewareHandler } from 'hono';

const tags = ['趨勢'];

export function registerTrendRoutes(deps: ApiDeps) {
  const router = createRouter();
  const auth = requireSession(deps);
  // 趨勢依個人資料的時區與每週目標計算；還沒建立角色時回傳 profile_required（64-align-member-api design.md
  // 「未建立角色時，需要個人資料的端點回傳 profile_required」）
  const profile: MiddlewareHandler<ApiEnv> = async (c, next) => {
    if (!(await hasProfile(deps.admin, c.get('session').userId))) {
      throw new EndpointError('profile_required');
    }
    return next();
  };

  router.openapi(
    createRoute({
      method: 'get',
      path: '/trends/summary',
      tags,
      summary: '週／月／年總量與上期比較',
      description:
        '不含隱藏與已刪除的紀錄；週為週一至週日，年為 1 月 1 日至 12 月 31 日。進行中的週期只算到今天（使用者時區），與上一個週期的同一天比較；已結束的週期整期對整期（FR-TRD-01、02）。',
      security: signedIn,
      middleware: [auth, profile] as const,
      request: { query: trendSummaryQuerySchema },
      responses: {
        200: jsonResponse(trendSummaryResponseSchema, '本期與上期總量'),
        ...errorResponses('unauthorized', 'invalid_request', 'profile_required'),
      },
    }),
    async (c) => {
      const { period, anchorDate } = c.req.valid('query');
      const { data, error } = await c
        .get('session')
        .db.rpc('get_trend_summary', { p_period: period, p_anchor_date: anchorDate });
      if (error) throw error;
      return c.json(data as TrendSummaryResponse, 200);
    },
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/trends/weekly-kcal',
      tags,
      summary: '每週各類型熱量',
      description: 'from 到 to 涵蓋的每一週（週一開始），沒有紀錄的週也列出（FR-TRD-03）。',
      security: signedIn,
      middleware: [auth, profile] as const,
      request: { query: weeklyKcalQuerySchema },
      responses: {
        200: jsonResponse(weeklyKcalResponseSchema, '每週熱量'),
        ...errorResponses('unauthorized', 'invalid_request', 'profile_required'),
      },
    }),
    async (c) => {
      const { from, to } = c.req.valid('query');
      const { data, error } = await c
        .get('session')
        .db.rpc('get_weekly_kcal', { p_from_date: from, p_to_date: to });
      if (error) throw error;
      return c.json({ weeks: data as WeeklyKcalResponse['weeks'] }, 200);
    },
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/trends/personal-records',
      tags,
      summary: '個人紀錄與連續運動週數',
      description:
        '最長距離、最長時間、最大爬升、最快 5 公里跑步、目前與最長連續週數（FR-TRD-04、06）。',
      security: signedIn,
      middleware: [auth, profile] as const,
      responses: {
        200: jsonResponse(personalRecordsResponseSchema, '個人紀錄'),
        ...errorResponses('unauthorized', 'profile_required'),
      },
    }),
    async (c) => {
      const { data, error } = await c.get('session').db.rpc('get_personal_records');
      if (error) throw error;
      return c.json(data as PersonalRecordsResponse, 200);
    },
  );

  return router;
}
