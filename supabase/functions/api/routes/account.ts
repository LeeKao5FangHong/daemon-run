// /api/v1/me：建立角色、本人的個人資料、密碼、通知設定、刪除帳號。
import { createRoute } from '@hono/zod-openapi';

import {
  cancelDeletionResponseSchema,
  createProfileRequestSchema,
  notificationPrefsSchema,
  profileSchema,
  requestDeletionRequestSchema,
  requestDeletionResponseSchema,
  updateProfileRequestSchema,
} from '../../../../src/types/api/account.ts';
import { changePasswordRequestSchema } from '../../../../src/types/api/auth.ts';
import { evaluateBadges } from '../../_shared/badges.ts';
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
  cancelAccountDeletion,
  createProfile,
  getNotificationPrefs,
  getProfile,
  requestAccountDeletion,
  saveNotificationPrefs,
  updateProfile,
} from '../services/account.ts';
import { changePassword } from '../services/auth.ts';
import { clearSessionCookies, requestDeps, requireSession, setSessionCookies } from '../session.ts';

const tags = ['個人資料與帳號'];

export function registerAccountRoutes(deps: ApiDeps) {
  const router = createRouter();
  const auth = requireSession(deps);

  router.openapi(
    createRoute({
      method: 'post',
      path: '/me/profile',
      tags,
      summary: '建立角色',
      description:
        '註冊第二步：信箱驗證後填性別、身高、體重，時區由前端自動帶入；暱稱沿用第一步（FR-AUTH-02、05、13）。consents 帶勾選同意的條款（FR-AUTH-23），不是目前版本時不建立、回傳 terms_outdated。已建立過回傳 conflict。',
      security: signedIn,
      middleware: [auth] as const,
      request: { body: jsonBody(createProfileRequestSchema) },
      responses: {
        201: jsonResponse(profileSchema, '建立的個人資料'),
        ...errorResponses(
          'unauthorized',
          'invalid_request',
          'email_not_verified',
          'conflict',
          'terms_outdated',
        ),
      },
    }),
    async (c) =>
      c.json(await createProfile(requestDeps(deps, c), c.get('session'), c.req.valid('json')), 201),
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/me/profile',
      tags,
      summary: '個人資料',
      description: 'FR-PROF-01、03..06。還沒建立角色時回傳 profile_required。',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: jsonResponse(profileSchema, '個人資料'),
        ...errorResponses('unauthorized', 'profile_required'),
      },
    }),
    async (c) => c.json(await getProfile(c.get('session')), 200),
  );

  router.openapi(
    createRoute({
      method: 'patch',
      path: '/me/profile',
      tags,
      summary: '修改個人資料',
      description:
        '只送要改的欄位。改體重不影響舊紀錄的熱量（FR-PROF-02）；每日、每週目標第一次設定立即生效，之後的修改從明天或下週一生效，回應含待生效的值（FR-PROF-06..08）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { body: jsonBody(updateProfileRequestSchema) },
      responses: {
        200: jsonResponse(profileSchema, '更新後的個人資料'),
        ...errorResponses('unauthorized', 'invalid_request', 'profile_required'),
      },
    }),
    async (c) => {
      const session = c.get('session');
      const changes = c.req.valid('json');
      const profile = await updateProfile(session, changes);
      // 每週目標影響連續達成徽章的進度；evaluateBadges 失敗只記錄，不讓更新失敗
      if (changes.weeklyGoalCount !== undefined) {
        await evaluateBadges(requestDeps(deps, c).admin, session.userId, null);
      }
      return c.json(profile, 200);
    },
  );

  router.openapi(
    createRoute({
      method: 'put',
      path: '/me/password',
      tags,
      summary: '修改密碼',
      description:
        '要輸入目前密碼；成功後其他裝置要重新登入，目前裝置會換發新的登入 Cookie（FR-ACC-01、NFR-ACC-01、02）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { body: jsonBody(changePasswordRequestSchema) },
      responses: {
        204: noContent,
        ...errorResponses('unauthorized', 'invalid_request', 'invalid_password'),
      },
    }),
    async (c) => {
      const session = await changePassword(
        requestDeps(deps, c),
        c.get('session'),
        c.req.valid('json'),
      );
      // 目前這個裝置換成新的登入憑證；其他裝置的已失效（NFR-ACC-02）。
      // 換發失敗時密碼仍已修改，清掉 Cookie，目前裝置也要用新密碼重新登入
      if (session) setSessionCookies(c, session);
      else clearSessionCookies(c);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/me/notification-prefs',
      tags,
      summary: '通知設定',
      description: 'FR-NOTI-04、05',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: jsonResponse(notificationPrefsSchema, '通知設定'),
        ...errorResponses('unauthorized'),
      },
    }),
    async (c) => c.json(await getNotificationPrefs(c.get('session')), 200),
  );

  router.openapi(
    createRoute({
      method: 'put',
      path: '/me/notification-prefs',
      tags,
      summary: '儲存通知設定',
      description: '帳號安全通知固定開啟，送出關閉也會存成開啟（FR-NOTI-04、AC-NOTI-05）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { body: jsonBody(notificationPrefsSchema) },
      responses: {
        200: jsonResponse(notificationPrefsSchema, '儲存後的通知設定'),
        ...errorResponses('unauthorized', 'invalid_request'),
      },
    }),
    async (c) => c.json(await saveNotificationPrefs(c.get('session'), c.req.valid('json')), 200),
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/me/deletion',
      tags,
      summary: '申請刪除帳號',
      description:
        '有密碼的帳號要輸入密碼；沒有密碼的帳號要在 5 分鐘內重新用 Google 登入確認，否則回 reauth_required（FR-ACC-14）。進入 30 天待刪除期並登出所有裝置（FR-ACC-02）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { body: jsonBody(requestDeletionRequestSchema) },
      responses: {
        200: jsonResponse(requestDeletionResponseSchema, '已申請'),
        ...errorResponses(
          'unauthorized',
          'invalid_request',
          'invalid_password',
          'reauth_required',
          'profile_required',
        ),
      },
    }),
    async (c) => {
      const result = await requestAccountDeletion(
        requestDeps(deps, c),
        c.get('session'),
        c.req.valid('json').password,
      );
      clearSessionCookies(c);
      return c.json(result, 200);
    },
  );

  router.openapi(
    createRoute({
      method: 'delete',
      path: '/me/deletion',
      tags,
      summary: '取消刪除帳號',
      description: '待刪除期間登入後可取消（FR-ACC-03）。',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: jsonResponse(cancelDeletionResponseSchema, '結果'),
        ...errorResponses('unauthorized'),
      },
    }),
    async (c) => c.json(await cancelAccountDeletion(c.get('session').db), 200),
  );

  return router;
}
