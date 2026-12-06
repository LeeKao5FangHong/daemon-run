// /api/v1/me：本人的個人資料、頭像、Email 與密碼、通知設定、刪除帳號。
import { createRoute } from '@hono/zod-openapi';

import {
  avatarUploadRequestSchema,
  cancelDeletionResponseSchema,
  notificationPrefsSchema,
  profileSchema,
  requestDeletionRequestSchema,
  requestDeletionResponseSchema,
  updateProfileRequestSchema,
} from '../../../../src/types/api/account.ts';
import {
  changeEmailRequestSchema,
  changePasswordRequestSchema,
} from '../../../../src/types/api/auth.ts';
import { EndpointError } from '../../_shared/errors.ts';
import type { ApiDeps } from '../deps.ts';
import {
  createRouter,
  errorResponses,
  jsonBody,
  jsonResponse,
  multipartBody,
  noContent,
  signedIn,
} from '../openapi.ts';
import {
  cancelAccountDeletion,
  downloadAvatar,
  getNotificationPrefs,
  getProfile,
  MAX_AVATAR_BYTES,
  requestAccountDeletion,
  saveNotificationPrefs,
  updateProfile,
  uploadAvatar,
} from '../services/account.ts';
import { changeEmail, changePassword } from '../services/auth.ts';
import { clearSessionCookies, requestDeps, requireSession, setSessionCookies } from '../session.ts';

const tags = ['個人資料與帳號'];

export function registerAccountRoutes(deps: ApiDeps) {
  const router = createRouter();
  const auth = requireSession(deps);

  router.openapi(
    createRoute({
      method: 'get',
      path: '/me/profile',
      tags,
      summary: '個人資料',
      description: 'FR-PROF-01、04..07',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: jsonResponse(profileSchema, '個人資料'),
        ...errorResponses('unauthorized', 'not_found'),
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
      description: '只送要改的欄位。改體重不影響舊紀錄的熱量（FR-PROF-03）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { body: jsonBody(updateProfileRequestSchema) },
      responses: {
        200: jsonResponse(profileSchema, '更新後的個人資料'),
        ...errorResponses('unauthorized', 'invalid_request', 'not_found'),
      },
    }),
    async (c) => c.json(await updateProfile(c.get('session'), c.req.valid('json')), 200),
  );

  router.openapi(
    createRoute({
      method: 'put',
      path: '/me/avatar',
      tags,
      summary: '上傳頭像',
      description: 'JPG 或 PNG，最大 5 MB；前端先裁成正方形（FR-PROF-02）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { body: multipartBody(avatarUploadRequestSchema) },
      responses: {
        204: noContent,
        ...errorResponses('unauthorized', 'invalid_request', 'file_too_large', 'invalid_file_type'),
      },
    }),
    async (c) => {
      const length = Number(c.req.header('Content-Length') ?? 0);
      if (length > MAX_AVATAR_BYTES + 64 * 1024) throw new EndpointError('file_too_large');
      const file = (c.req.valid('form') as Record<string, unknown>).file;
      if (!(file instanceof Blob)) throw new EndpointError('invalid_request');
      await uploadAvatar(c.get('session'), file);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/me/avatar',
      tags,
      summary: '頭像圖片',
      description: '可以直接當 <img src> 使用；沒有頭像回傳 not_found。',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: {
          description: '頭像圖片',
          content: {
            'image/jpeg': { schema: { type: 'string', format: 'binary' } },
            'image/png': { schema: { type: 'string', format: 'binary' } },
          },
        },
        ...errorResponses('unauthorized', 'not_found'),
      },
    }),
    async (c) => {
      const image = await downloadAvatar(c.get('session'));
      return c.body(await image.arrayBuffer(), 200, {
        'Content-Type': image.type || 'application/octet-stream',
        'Cache-Control': 'private, max-age=3600',
      });
    },
  );

  router.openapi(
    createRoute({
      method: 'put',
      path: '/me/password',
      tags,
      summary: '修改密碼',
      description:
        '要輸入目前密碼；成功後其他裝置要重新登入，目前裝置會換發新的登入 Cookie（FR-ACC-02、NFR-ACC-02）。',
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
      method: 'put',
      path: '/me/email',
      tags,
      summary: '修改 Email',
      description:
        '要輸入目前密碼；新 Email 收到確認信並確認後才生效，在那之前仍用舊 Email 登入（FR-ACC-01）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { body: jsonBody(changeEmailRequestSchema) },
      responses: {
        202: noContent,
        ...errorResponses('unauthorized', 'invalid_request', 'invalid_password', 'email_taken'),
      },
    }),
    async (c) => {
      await changeEmail(requestDeps(deps, c), c.get('session'), c.req.valid('json'));
      return c.body(null, 202);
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
      description: '要輸入密碼；進入 30 天待刪除期並登出所有裝置（FR-ACC-03）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { body: jsonBody(requestDeletionRequestSchema) },
      responses: {
        200: jsonResponse(requestDeletionResponseSchema, '已申請'),
        ...errorResponses('unauthorized', 'invalid_request', 'invalid_password', 'not_found'),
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
      description: '待刪除期間登入後可取消（FR-ACC-04）。',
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
