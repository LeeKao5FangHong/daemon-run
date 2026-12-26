// /api/v1/auth/google/*：Google 登入與註冊（FR-AUTH-12、17..21）。
// 兩支都是瀏覽器整頁導向（不是 fetch），所以回應是 302，不是 JSON；失敗一律回登入頁並帶 ?google=failed。
import { createRoute, z } from '@hono/zod-openapi';
import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';

import { EndpointError } from '../../_shared/errors.ts';
import type { ApiDeps } from '../deps.ts';
import { createRouter, errorResponses } from '../openapi.ts';
import { deviceTokenOrNew, recordSignInDevice } from '../services/devices.ts';
import {
  codeChallengeOf,
  exchangeGoogleCode,
  finishGoogleSignIn,
  googleAuthorizeUrl,
  isTrustedFrontendOrigin,
  newCodeVerifier,
} from '../services/googleAuth.ts';
import { subjectOf } from '../services/googleReauth.ts';
import {
  ACCESS_COOKIE,
  readDeviceCookie,
  requestDeps,
  setDeviceCookie,
  setSessionCookies,
} from '../session.ts';

const tags = ['登入'];

const VERIFIER_COOKIE = 'dr_oauth_v';
const ORIGIN_COOKIE = 'dr_oauth_o';
// 重新確認身分（FR-ACC-11）：發起時記下目的，回呼時不當成一般登入
const PURPOSE_COOKIE = 'dr_oauth_p';
const OAUTH_COOKIE_MAX_AGE_SEC = 10 * 60;
const COOKIE_PATH = '/api';
const CALLBACK_PATH = '/api/v1/auth/google/callback';
const LOGIN_FAILED_PATH = '/login?google=failed';
const HOME_PATH = '/';
const REGISTER_PROFILE_PATH = '/register/profile';
// 重新確認後回到設定頁：reauth=delete 接著申請刪除帳號，reauth=failed 顯示失敗提示
const REAUTH_DONE_PATH = '/profile?reauth=delete';
const REAUTH_FAILED_PATH = '/profile?reauth=failed';

const oauthCookie = {
  path: COOKIE_PATH,
  httpOnly: true,
  secure: true,
  sameSite: 'Lax',
  maxAge: OAUTH_COOKIE_MAX_AGE_SEC,
} as const;

/** 發起登入的前端網站：整頁導向沒有 Origin 標頭，改看 Referer；都沒有時用 APP_URL */
function frontendOriginOf(c: Context, deps: ApiDeps): string | undefined {
  const candidates = [c.req.header('Origin'), c.req.header('Referer'), deps.appUrl];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const origin = new URL(candidate).origin;
      if (isTrustedFrontendOrigin(origin, deps.appUrl)) return origin;
    } catch {
      // 不是網址就換下一個
    }
  }
  return undefined;
}

function clearOauthCookies(c: Context): void {
  for (const name of [VERIFIER_COOKIE, ORIGIN_COOKIE, PURPOSE_COOKIE]) {
    deleteCookie(c, name, { path: COOKIE_PATH, secure: true });
  }
}

export function registerGoogleAuthRoutes(deps: ApiDeps) {
  const router = createRouter();

  router.openapi(
    createRoute({
      method: 'get',
      path: '/auth/google/start',
      tags,
      summary: '開始 Google 登入或註冊',
      description:
        '瀏覽器整頁導向這個網址。後端產生 PKCE 驗證值存進 10 分鐘的 HttpOnly Cookie，再導向 Google 授權（FR-AUTH-12）。Google 登入與註冊走同一個流程。',
      request: {
        query: z.object({
          reauth: z
            .enum(['delete'])
            .optional()
            .describe('已登入且沒有密碼的帳號，申請刪除帳號前重新確認身分（FR-ACC-11）'),
        }),
      },
      responses: {
        302: { description: '導向 Google 授權畫面' },
        ...errorResponses('invalid_request'),
      },
    }),
    async (c) => {
      const origin = frontendOriginOf(c, deps);
      if (!origin) throw new EndpointError('invalid_request');
      const verifier = newCodeVerifier();
      setCookie(c, VERIFIER_COOKIE, verifier, oauthCookie);
      setCookie(c, ORIGIN_COOKIE, origin, oauthCookie);
      const { reauth } = c.req.valid('query');
      if (reauth) setCookie(c, PURPOSE_COOKIE, reauth, oauthCookie);
      return c.redirect(
        googleAuthorizeUrl(deps, `${origin}${CALLBACK_PATH}`, await codeChallengeOf(verifier)),
        302,
      );
    },
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/auth/google/callback',
      tags,
      summary: 'Google 授權完成後的回呼',
      description:
        'Supabase 帶著授權碼回到這裡。換到 session 後寫入和密碼登入相同的登入 Cookie（保持 30 天），不認得的裝置發新裝置通知；已有帳號進首頁，還沒建立角色進建立角色頁（FR-AUTH-17、18、21）。取消、失敗、Google 沒有回報信箱已驗證時，回登入頁並帶 ?google=failed，不說明原因（FR-AUTH-19）。',
      request: {
        query: z.object({
          code: z.string().optional(),
          error: z.string().optional(),
          error_description: z.string().optional(),
        }),
      },
      responses: { 302: { description: '導回前端網站' }, ...errorResponses('invalid_request') },
    }),
    async (c) => {
      const verifier = getCookie(c, VERIFIER_COOKIE);
      const cookieOrigin = getCookie(c, ORIGIN_COOKIE);
      const isReauth = getCookie(c, PURPOSE_COOKIE) === 'delete';
      clearOauthCookies(c);
      const origin =
        cookieOrigin && isTrustedFrontendOrigin(cookieOrigin, deps.appUrl)
          ? cookieOrigin
          : frontendOriginOf(c, deps);
      // 連回哪個網站都不知道時沒地方可導
      if (!origin) throw new EndpointError('invalid_request');
      const failed = () =>
        c.redirect(`${origin}${isReauth ? REAUTH_FAILED_PATH : LOGIN_FAILED_PATH}`, 302);

      const { code, error } = c.req.valid('query');
      if (error || !code || !verifier) {
        console.error('google callback rejected', {
          error,
          hasCode: Boolean(code),
          hasVerifier: Boolean(verifier),
        });
        return failed();
      }

      const requestScoped = requestDeps(deps, c);
      const session = await exchangeGoogleCode(requestScoped, code, verifier).catch((cause) => {
        console.error('google code exchange failed', cause);
        return null;
      });
      if (!session) return failed();

      if (isReauth) {
        // 重新確認身分：必須和登入中的是同一個帳號，不換人登入、不發新裝置通知（FR-ACC-11）
        const currentUserId = subjectOf(getCookie(c, ACCESS_COOKIE) ?? '');
        if (!currentUserId || session.user.id !== currentUserId) return failed();
        setSessionCookies(c, session);
        return c.redirect(`${origin}${REAUTH_DONE_PATH}`, 302);
      }

      const signedIn = await finishGoogleSignIn(requestScoped, session).catch((cause) => {
        console.error('google sign-in finish failed', cause);
        return null;
      });
      if (!signedIn) return failed();

      setSessionCookies(c, signedIn.session);
      const deviceToken = deviceTokenOrNew(readDeviceCookie(c));
      setDeviceCookie(c, deviceToken);
      // 帳號還沒有任何已知裝置（第一次用 Google 註冊）時只登記、不通知（FR-AUTH-21）
      await recordSignInDevice(requestScoped, {
        userId: signedIn.user.id,
        email: signedIn.user.email,
        token: deviceToken,
        notifyIfNew: true,
      });
      return c.redirect(
        `${origin}${signedIn.user.hasProfile ? HOME_PATH : REGISTER_PROFILE_PATH}`,
        302,
      );
    },
  );

  return router;
}
