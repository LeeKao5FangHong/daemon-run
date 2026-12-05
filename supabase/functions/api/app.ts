// /api/v1 的 Hono app（21-supabase-schema design.md「前端一律呼叫 /api/v1，由單一 Edge Function api 提供」）。
// Supabase 依函式名稱轉發，函式收到的路徑是 /api/v1/...；Vite proxy 與正式環境的轉發也用同一組路徑。
import { OpenAPIHono } from '@hono/zod-openapi';

import { errorResponseSchema } from '../../../src/types/api/errors.ts';

export const API_BASE_PATH = '/api/v1';

export function createApp(): OpenAPIHono {
  const app = new OpenAPIHono().basePath(API_BASE_PATH);

  app.openAPIRegistry.register('ErrorResponse', errorResponseSchema);

  app.doc31('/openapi.json', {
    openapi: '3.1.0',
    info: {
      title: 'daemon run API',
      version: '1',
      description:
        '前端使用的全部 API。失敗時回傳 `{ "error": { "code" } }`；v1 內只做相容的變更。',
    },
  });

  // Swagger UI 頁面放在前端的 public/api-docs/：Supabase 會把函式回應的 HTML 改成 text/plain

  return app;
}

export const app = createApp();
