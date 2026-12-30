// /api/v1 的 Hono app（21-supabase-schema design.md「前端一律呼叫 /api/v1，由單一 Edge Function api 提供」）。
// Supabase 依函式名稱轉發，函式收到的路徑是 /api/v1/...；Vite proxy 與正式環境的轉發也用同一組路徑。
// Swagger UI 頁面放在前端的 public/api-docs/：Supabase 會把函式回應的 HTML 改成 text/plain。
import { OpenAPIHono } from '@hono/zod-openapi';
import { ZodError } from 'zod';

import { EndpointError } from '../_shared/errors.ts';
import type { ApiDeps } from './deps.ts';
import { registerAccessKeyRoutes } from './routes/accessKeys.ts';
import { registerAccountRoutes } from './routes/account.ts';
import { registerActivityRoutes } from './routes/activities.ts';
import { registerAuthRoutes } from './routes/auth.ts';
import { registerGoogleAuthRoutes } from './routes/googleAuth.ts';
import { registerConsentRoutes } from './routes/consents.ts';
import { registerFriendRoutes } from './routes/friends.ts';
import { registerCharacterRoutes } from './routes/character.ts';
import { registerGemOrderRoutes } from './routes/gemOrders.ts';
import { registerJobRoutes } from './routes/jobs.ts';
import { registerNotificationRoutes } from './routes/notifications.ts';
import { registerTagRoutes } from './routes/tags.ts';
import { registerTestToolRoutes } from './routes/testTools.ts';
import { registerTrendRoutes } from './routes/trends.ts';
import { ACCESS_COOKIE, csrfGuard, type ApiEnv } from './session.ts';

export const API_BASE_PATH = '/api/v1';

export function createApp(deps: ApiDeps) {
  const app = new OpenAPIHono<ApiEnv>().basePath(API_BASE_PATH);

  app.use('*', csrfGuard);

  app.onError((error, c) => {
    if (error instanceof EndpointError) {
      const body = {
        code: error.code,
        ...(error.remainingAttempts === undefined
          ? {}
          : { remainingAttempts: error.remainingAttempts }),
        ...(error.shortfall === undefined ? {} : { shortfall: error.shortfall }),
      };
      if (error.retryAfterSec !== undefined) c.header('Retry-After', String(error.retryAfterSec));
      return c.json({ error: body }, error.status as 400);
    }
    if (error instanceof ZodError) return c.json({ error: { code: 'invalid_request' } }, 400);
    console.error(error);
    return c.json({ error: { code: 'unknown' } }, 500);
  });
  app.notFound((c) => c.json({ error: { code: 'not_found' } }, 404));

  app.openAPIRegistry.registerComponent('securitySchemes', 'cookieAuth', {
    type: 'apiKey',
    in: 'cookie',
    name: ACCESS_COOKIE,
    description: '登入後由 API 設定的 HttpOnly Cookie，瀏覽器自動帶上',
  });
  app.openAPIRegistry.registerComponent('securitySchemes', 'bearerAuth', {
    type: 'http',
    scheme: 'bearer',
    description:
      'Supabase Auth 的 access token（給測試與 Swagger UI 試打用），或個人存取金鑰（drk_ 開頭，只能 GET 運動紀錄、趨勢與標籤，見「個人存取金鑰」）',
  });

  app.route('/', registerAuthRoutes(deps));
  app.route('/', registerGoogleAuthRoutes(deps));
  app.route('/', registerAccountRoutes(deps));
  app.route('/', registerConsentRoutes(deps));
  app.route('/', registerAccessKeyRoutes(deps));
  app.route('/', registerActivityRoutes(deps));
  app.route('/', registerTagRoutes(deps));
  app.route('/', registerTrendRoutes(deps));
  app.route('/', registerNotificationRoutes(deps));
  app.route('/', registerJobRoutes(deps));
  app.route('/', registerFriendRoutes(deps));
  app.route('/', registerCharacterRoutes(deps));
  app.route('/', registerGemOrderRoutes(deps));
  if (deps.testEndpoints) app.route('/', registerTestToolRoutes(deps));

  app.doc31('/openapi.json', {
    openapi: '3.1.0',
    info: {
      title: 'daemon run API',
      version: '1',
      description: [
        '前端使用的全部 API。',
        '',
        '- 失敗時回傳 `{ "error": { "code" } }`，代碼見各路由的錯誤回應；code_invalid 另帶 remainingAttempts，insufficient_coins 另帶 shortfall。',
        '- 時間點一律是 epoch 毫秒（UTC）；日期是使用者時區的 YYYY-MM-DD。',
        '- 用 Cookie 登入時，POST、PUT、PATCH、DELETE 要帶 `X-Requested-With: daemon-run`。',
        '- 個人存取金鑰（`Authorization: Bearer drk_...`）只能 GET 運動紀錄、趨勢與標籤；其他方法與端點回傳 access_key_forbidden；每把金鑰每分鐘最多 60 次，超過回傳 rate_limited。',
        '- 登入後的 API 依使用者每分鐘限制次數（讀取 120、一般寫入 30、GPX 匯入與 GPS 上傳 10），超過時回 429 rate_limited 並帶 Retry-After（秒）。',
        '- v1 內只做相容的變更；不相容的變更會開 /api/v2。',
      ].join('\n'),
    },
  });

  return app;
}
