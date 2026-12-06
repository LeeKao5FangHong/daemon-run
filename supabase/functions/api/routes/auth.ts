// /api/v1/auth：註冊、登入、登出、目前登入狀態、忘記與重設密碼。
import { createRoute } from '@hono/zod-openapi';

import {
  currentUserSchema,
  forgotPasswordRequestSchema,
  loginRequestSchema,
  resetPasswordRequestSchema,
  signupRequestSchema,
} from '../../../../src/types/api/auth.ts';
import type { ApiDeps } from '../deps.ts';
import {
  createRouter,
  errorResponses,
  jsonBody,
  jsonResponse,
  noContent,
  signedIn,
} from '../openapi.ts';
import {
  logIn,
  logOut,
  requestPasswordReset,
  resetPassword,
  signUp,
  toCurrentUser,
} from '../services/auth.ts';
import { clearSessionCookies, requestDeps, requireSession, setSessionCookies } from '../session.ts';

const tags = ['登入'];

export function registerAuthRoutes(deps: ApiDeps) {
  const router = createRouter();
  const auth = requireSession(deps);

  router.openapi(
    createRoute({
      method: 'post',
      path: '/auth/signup',
      tags,
      summary: '註冊並登入',
      description:
        '一次送出註冊兩個步驟的欄位，建立帳號與個人資料並設定登入 Cookie（FR-AUTH-01、02、04）。',
      request: { body: jsonBody(signupRequestSchema) },
      responses: {
        201: jsonResponse(currentUserSchema, '已註冊並登入'),
        ...errorResponses('invalid_request', 'email_taken', 'rate_limited'),
      },
    }),
    async (c) => {
      const { user, session } = await signUp(requestDeps(deps, c), c.req.valid('json'));
      setSessionCookies(c, session);
      return c.json(user, 201);
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/auth/login',
      tags,
      summary: '登入',
      description:
        'Email 或密碼錯誤都回傳 invalid_credentials；連續 5 次失敗鎖定 15 分鐘（FR-AUTH-06、NFR-AUTH-02、03）。登入狀態保持 30 天。',
      request: { body: jsonBody(loginRequestSchema) },
      responses: {
        200: jsonResponse(currentUserSchema, '已登入'),
        ...errorResponses(
          'invalid_request',
          'invalid_credentials',
          'account_locked',
          'rate_limited',
        ),
      },
    }),
    async (c) => {
      const { user, session } = await logIn(requestDeps(deps, c), c.req.valid('json'));
      setSessionCookies(c, session);
      return c.json(user, 200);
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/auth/logout',
      tags,
      summary: '登出',
      description: '撤銷這個裝置的登入並清除 Cookie（FR-AUTH-08）。',
      security: signedIn,
      middleware: [auth] as const,
      responses: { 204: noContent, ...errorResponses('unauthorized') },
    }),
    async (c) => {
      await logOut(requestDeps(deps, c), c.get('session'));
      clearSessionCookies(c);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/auth/session',
      tags,
      summary: '目前登入的使用者',
      description: '前端啟動時呼叫；沒有登入回傳 unauthorized（AC-AUTH-07）。',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: jsonResponse(currentUserSchema, '目前登入的使用者'),
        ...errorResponses('unauthorized'),
      },
    }),
    async (c) => {
      const session = c.get('session');
      return c.json(
        toCurrentUser({
          id: session.userId,
          email: session.email,
          email_confirmed_at: session.emailVerified ? 'verified' : undefined,
        }),
        200,
      );
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/auth/password/forgot',
      tags,
      summary: '忘記密碼',
      description:
        '不論 Email 是否已註冊都回傳 204；只有已註冊者會收到重設信，連結 30 分鐘內有效、只能用一次（FR-AUTH-09、NFR-AUTH-02）。',
      request: { body: jsonBody(forgotPasswordRequestSchema) },
      responses: { 204: noContent, ...errorResponses('invalid_request') },
    }),
    async (c) => {
      await requestPasswordReset(requestDeps(deps, c), c.req.valid('json').email);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/auth/password/reset',
      tags,
      summary: '重設密碼',
      description:
        'tokenHash 來自重設信的連結。連結過期或已使用回傳 reset_link_invalid（AC-AUTH-12）；成功後所有裝置都要重新登入。',
      request: { body: jsonBody(resetPasswordRequestSchema) },
      responses: { 204: noContent, ...errorResponses('invalid_request', 'reset_link_invalid') },
    }),
    async (c) => {
      await resetPassword(requestDeps(deps, c), c.req.valid('json'));
      return c.body(null, 204);
    },
  );

  return router;
}
