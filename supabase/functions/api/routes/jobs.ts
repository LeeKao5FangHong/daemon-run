// 排程入口（40-notify-email-weekly-summary design.md「排程入口」）：pg_cron 經 pg_net 呼叫。
// 不是給前端的 API，不列在 OpenAPI 文件；要帶 Authorization: Bearer <JOBS_SECRET>。
import { Hono } from 'hono';

import { EndpointError } from '../../_shared/errors.ts';
import type { ApiDeps } from '../deps.ts';
import type { ApiEnv } from '../session.ts';

/** 比較兩個字串時不因長度以外的內容提早結束，避免從回應時間猜出密鑰 */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function registerJobRoutes(deps: ApiDeps) {
  const router = new Hono<ApiEnv>();

  router.use('/internal/jobs/*', async (c, next) => {
    const secret = deps.jobs?.secret;
    const header = c.req.header('Authorization') ?? '';
    const given = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
    if (!secret || !given || !safeEqual(given, secret)) throw new EndpointError('unauthorized');
    return next();
  });

  // 沒有寄信設定時不認領任何通知，留在佇列等設定好再寄；回 200 免得排程每 5 分鐘記一筆錯誤
  router.post('/internal/jobs/dispatch-emails', async (c) => {
    const dispatch = deps.jobs!.dispatchEmails;
    if (!dispatch) return c.json({ sent: 0, failed: 0, disabled: true }, 200);
    return c.json(await dispatch(), 200);
  });

  router.post('/internal/jobs/weekly-summaries', async (c) =>
    c.json(await deps.jobs!.runWeeklySummaries(), 200),
  );

  router.post('/internal/jobs/workout-reminders', async (c) =>
    c.json(await deps.jobs!.runWorkoutReminders(), 200),
  );

  router.post('/internal/jobs/access-key-expiry', async (c) =>
    c.json(await deps.jobs!.runAccessKeyExpiryReminders(), 200),
  );

  return router;
}
