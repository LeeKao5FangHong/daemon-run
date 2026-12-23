// /api/v1/auth：註冊第一步、重寄與驗證信箱、登入、登出、目前登入狀態、忘記密碼與設定新密碼。
import { createRoute } from '@hono/zod-openapi';

import {
  currentUserSchema,
  forgotPasswordRequestSchema,
  loginRequestSchema,
  resendSignupRequestSchema,
  resetPasswordRequestSchema,
  signupRequestSchema,
  signupResponseSchema,
  verifyEmailRequestSchema,
  verifyResetCodeRequestSchema,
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
import { hasProfile } from '../services/account.ts';
import {
  logIn,
  logOut,
  requestPasswordResetCode,
  resendSignup,
  resetPassword,
  signUp,
  toCurrentUser,
  verifyEmail,
  verifyResetCode,
} from '../services/auth.ts';
import { deviceTokenOrNew, recordSignInDevice } from '../services/devices.ts';
import {
  clearResetCookie,
  clearSessionCookies,
  readDeviceCookie,
  readResetCookie,
  requestDeps,
  requireSession,
  setDeviceCookie,
  setResetCookie,
  setSessionCookies,
} from '../session.ts';

const tags = ['登入'];

export function registerAuthRoutes(deps: ApiDeps) {
  const router = createRouter();
  const auth = requireSession(deps);

  router.openapi(
    createRoute({
      method: 'post',
      path: '/auth/signup',
      tags,
      summary: '註冊第一步',
      description:
        '建立未驗證的帳號並寄驗證信，不登入（FR-AUTH-01、03）。已驗證的信箱回傳 email_taken（FR-AUTH-04）；未驗證的信箱以新資料重建並重寄驗證信。',
      request: { body: jsonBody(signupRequestSchema) },
      responses: {
        202: jsonResponse(signupResponseSchema, '已寄出驗證信'),
        ...errorResponses('invalid_request', 'captcha_failed', 'email_taken', 'rate_limited'),
      },
    }),
    async (c) => {
      const body = c.req.valid('json');
      await signUp(requestDeps(deps, c), body);
      return c.json({ email: body.email.trim() }, 202);
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/auth/signup/resend',
      tags,
      summary: '重寄驗證信',
      description: '只寄給未驗證的帳號；任何信箱都回傳 204（FR-AUTH-03）。',
      request: { body: jsonBody(resendSignupRequestSchema) },
      responses: {
        204: noContent,
        ...errorResponses('invalid_request', 'captcha_failed', 'rate_limited'),
      },
    }),
    async (c) => {
      const { email, captchaToken } = c.req.valid('json');
      await resendSignup(requestDeps(deps, c), email, captchaToken);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/auth/email/verify',
      tags,
      summary: '驗證信箱並登入',
      description:
        'tokenHash 來自驗證信的連結（30 分鐘內有效、只能用一次）。成功後設定登入 Cookie，hasProfile 為 false 時前端顯示註冊成功畫面並進入建立角色（FR-AUTH-03、13、AC-AUTH-06）。',
      request: { body: jsonBody(verifyEmailRequestSchema) },
      responses: {
        200: jsonResponse(currentUserSchema, '已驗證並登入'),
        ...errorResponses('invalid_request', 'verification_link_invalid', 'rate_limited'),
      },
    }),
    async (c) => {
      const requestScoped = requestDeps(deps, c);
      const { user, session } = await verifyEmail(requestScoped, c.req.valid('json').tokenHash);
      setSessionCookies(c, session);
      // 註冊後第一次登入：只記為已知裝置，不發新裝置通知（AC-NOTI-11）
      const deviceToken = deviceTokenOrNew(readDeviceCookie(c));
      setDeviceCookie(c, deviceToken);
      await recordSignInDevice(requestScoped, {
        userId: user.id,
        email: user.email,
        token: deviceToken,
        notifyIfNew: false,
      });
      return c.json(user, 200);
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/auth/login',
      tags,
      summary: '登入',
      description:
        'Email 或密碼錯誤都回傳 invalid_credentials；連續 5 次失敗鎖定 15 分鐘（FR-AUTH-06、NFR-AUTH-02、03）。信箱未驗證時回傳 email_not_verified。登入狀態保持到最後一次使用後 30 天（FR-AUTH-07）。',
      request: { body: jsonBody(loginRequestSchema) },
      responses: {
        200: jsonResponse(currentUserSchema, '已登入'),
        ...errorResponses(
          'invalid_request',
          'captcha_failed',
          'invalid_credentials',
          'email_not_verified',
          'account_locked',
          'rate_limited',
        ),
      },
    }),
    async (c) => {
      const requestScoped = requestDeps(deps, c);
      const { user, session } = await logIn(requestScoped, c.req.valid('json'));
      setSessionCookies(c, session);
      // 不認得的裝置發新裝置通知（FR-NOTI-10、AC-NOTI-09、10）
      const deviceToken = deviceTokenOrNew(readDeviceCookie(c));
      setDeviceCookie(c, deviceToken);
      await recordSignInDevice(requestScoped, {
        userId: user.id,
        email: user.email,
        token: deviceToken,
        notifyIfNew: true,
      });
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
      description:
        '前端啟動時呼叫；沒有登入回傳 unauthorized（AC-AUTH-07）。hasProfile 為 false 時導向建立角色。',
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
        toCurrentUser(
          {
            id: session.userId,
            email: session.email,
            email_confirmed_at: session.emailVerified ? 'verified' : undefined,
          },
          await hasProfile(deps.admin, session.userId),
        ),
        200,
      );
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/auth/password/forgot',
      tags,
      summary: '忘記密碼：寄驗證碼',
      description:
        '不論 Email 是否已註冊都回傳 204；只有已註冊者收到 6 位數驗證碼。同一 Email 兩次申請須間隔 60 秒（FR-AUTH-09、NFR-AUTH-02、AC-AUTH-16）。',
      request: { body: jsonBody(forgotPasswordRequestSchema) },
      responses: {
        204: noContent,
        ...errorResponses('invalid_request', 'captcha_failed', 'rate_limited'),
      },
    }),
    async (c) => {
      const { email, captchaToken } = c.req.valid('json');
      await requestPasswordResetCode(requestDeps(deps, c), email, captchaToken);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/auth/password/verify',
      tags,
      summary: '忘記密碼：驗證驗證碼',
      description:
        '驗證碼 30 分鐘內有效、只能用一次、最多輸錯 3 次。輸錯回傳 code_invalid 與 remainingAttempts；失效回傳 code_expired（AC-AUTH-12、15）。正確時設定 10 分鐘有效的 Cookie，用來設定新密碼。',
      request: { body: jsonBody(verifyResetCodeRequestSchema) },
      responses: {
        204: noContent,
        ...errorResponses('invalid_request', 'code_invalid', 'code_expired', 'rate_limited'),
      },
    }),
    async (c) => {
      const accessToken = await verifyResetCode(requestDeps(deps, c), c.req.valid('json'));
      setResetCookie(c, accessToken);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/auth/password/reset',
      tags,
      summary: '忘記密碼：設定新密碼',
      description:
        '要先通過驗證碼驗證（Cookie）；沒有或已失效回傳 code_expired。成功後所有裝置都要重新登入（AC-AUTH-13）。',
      request: { body: jsonBody(resetPasswordRequestSchema) },
      responses: { 204: noContent, ...errorResponses('invalid_request', 'code_expired') },
    }),
    async (c) => {
      await resetPassword(requestDeps(deps, c), readResetCookie(c), c.req.valid('json').password);
      clearResetCookie(c);
      return c.body(null, 204);
    },
  );

  return router;
}
