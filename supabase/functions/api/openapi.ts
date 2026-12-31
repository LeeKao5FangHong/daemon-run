// 定義路由用的共用工具：每條路由都用 createRoute 寫出請求、回應與錯誤代碼，OpenAPI 文件由這些定義產生。
import { OpenAPIHono, type Hook } from '@hono/zod-openapi';
import type { Context } from 'hono';
import type { z, ZodError } from 'zod';

import { endpointErrorStatus, type EndpointErrorCode } from '../_shared/errors.ts';
import { errorResponseSchema } from '../../../src/types/api/errors.ts';
import type { ApiEnv } from './session.ts';

const MAX_LOGGED_ISSUES = 5;

/**
 * 驗證失敗一律回傳 invalid_request，不回傳 Zod 的錯誤細節；哪一欄、哪條規則沒過寫進函式日誌供追查。
 * 只記欄位路徑與規則，不記使用者送來的內容（Zod 內建的 message 可能帶內容，只用自訂規則的 message）
 */
export function invalidRequest(c: Context, error: ZodError) {
  const issues = error.issues
    .slice(0, MAX_LOGGED_ISSUES)
    .map(({ path, code, message }) => `${path.join('.')}: ${code === 'custom' ? message : code}`);
  console.warn('invalid request', `${c.req.method} ${c.req.path}`, issues);
  return c.json({ error: { code: 'invalid_request' as const } }, 400);
}

const invalidRequestHook: Hook<unknown, ApiEnv, string, unknown> = (result, c) => {
  if (!result.success) return invalidRequest(c, result.error);
};

export function createRouter(): OpenAPIHono<ApiEnv> {
  return new OpenAPIHono<ApiEnv>({ defaultHook: invalidRequestHook });
}

export function jsonBody<T extends z.ZodType>(schema: T, description?: string) {
  return {
    required: true,
    description,
    content: { 'application/json': { schema } },
  } as const;
}

export function multipartBody<T extends z.ZodType>(schema: T, description?: string) {
  return {
    required: true,
    description,
    content: { 'multipart/form-data': { schema } },
  } as const;
}

export function jsonResponse<T extends z.ZodType>(schema: T, description: string) {
  return { description, content: { 'application/json': { schema } } } as const;
}

export const noContent = { description: '成功，沒有回應本文' } as const;

/** 依 HTTP 狀態分組列出可能的錯誤代碼，寫進文件 */
export function errorResponses(...codes: EndpointErrorCode[]) {
  const byStatus: Record<number, EndpointErrorCode[]> = {};
  for (const code of codes) (byStatus[endpointErrorStatus[code]] ??= []).push(code);
  return Object.fromEntries(
    Object.entries(byStatus).map(([status, list]) => [
      status,
      {
        description: `error.code：${list.join('、')}`,
        content: { 'application/json': { schema: errorResponseSchema } },
      },
    ]),
  );
}

/** 需要登入的路由：Cookie（瀏覽器）或 Bearer（測試、Swagger UI） */
export const signedIn: Record<string, string[]>[] = [{ cookieAuth: [] }, { bearerAuth: [] }];
