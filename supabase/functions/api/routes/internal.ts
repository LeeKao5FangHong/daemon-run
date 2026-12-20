// /api/v1/internal：只給排程呼叫的端點，不列在 OpenAPI 文件（前端不使用）。
// 每週摘要（#40）：pg_cron 每 15 分鐘經 pg_net 呼叫，帶 Authorization: Bearer <CRON_SECRET>。
import { EndpointError } from '../../_shared/errors.ts';
import type { ApiDeps } from '../deps.ts';
import { createRouter } from '../openapi.ts';
import { runWeeklySummary } from '../services/weeklySummary.ts';

/** 比對密鑰；長度不同時直接不符，相同時逐字元比較完，不因提早結束透露位置 */
export function isSameSecret(given: string, expected: string): boolean {
  const a = new TextEncoder().encode(given);
  const b = new TextEncoder().encode(expected);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

export function registerInternalRoutes(deps: ApiDeps) {
  const router = createRouter();

  router.post('/internal/weekly-summary', async (c) => {
    const header = c.req.header('Authorization') ?? '';
    const given = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
    if (!deps.cronSecret || !isSameSecret(given, deps.cronSecret)) {
      throw new EndpointError('unauthorized');
    }
    return c.json(await runWeeklySummary(deps), 200);
  });

  return router;
}
