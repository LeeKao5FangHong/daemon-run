// /api/v1/friends：好友系統（#228；09-friend/friend.md FR-FRND-01..21）。
import { createRoute } from '@hono/zod-openapi';
import type { ZodType } from 'zod';

import { idParamSchema } from '../../../../src/types/api/common.ts';
import {
  blockedListResponseSchema,
  friendFavoriteRequestSchema,
  friendRequestListResponseSchema,
  friendUidRequestSchema,
  friendUidResponseSchema,
  friendListResponseSchema,
  friendRemarkRequestSchema,
  friendSchema,
  incomingNudgesResponseSchema,
  inviteResponseSchema,
  inviteSchema,
  myStatsSchema,
  nudgeResponseSchema,
  profileDisplaySchema,
  redeemInviteRequestSchema,
  sendRequestResponseSchema,
  uidLookupResponseSchema,
} from '../../../../src/types/api/friends.ts';
import type { ApiDeps } from '../deps.ts';
import { createRouter, errorResponses, jsonResponse, noContent, signedIn } from '../openapi.ts';
import {
  acceptFriendRequest,
  blockFriend,
  closeInvite,
  createInvite,
  declineFriendRequest,
  getFriendUid,
  getInvite,
  getMyDisplay,
  getMyStats,
  listBlocked,
  listFriendRequests,
  listFriends,
  lookupFriendUid,
  nudgeFriend,
  redeemInvite,
  removeFriend,
  saveMyDisplay,
  sendFriendRequest,
  setFavorite,
  setRemark,
  takeIncomingNudges,
  unblockUser,
} from '../services/friends.ts';
import { requireSession } from '../session.ts';

const jsonBody = <T extends ZodType>(schema: T) => ({
  content: { 'application/json': { schema } },
  required: true as const,
});

export function registerFriendRoutes(deps: ApiDeps) {
  const router = createRouter();
  const auth = requireSession(deps);
  const tags = ['好友'];

  router.openapi(
    createRoute({
      method: 'get',
      path: '/friends',
      tags,
      summary: '好友列表',
      description:
        '依加入順序。對方隱藏的展示項目對應的欄位不會出現（NFR-FRND-01）；上線狀態只回區間（FR-FRND-09）。',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: jsonResponse(friendListResponseSchema, '好友'),
        ...errorResponses('unauthorized'),
      },
    }),
    async (c) => c.json(await listFriends(c.get('session').db), 200),
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/friends/blocked',
      tags,
      summary: '黑名單',
      description: '依加入時間新到舊（FR-FRND-14）。',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: jsonResponse(blockedListResponseSchema, '黑名單'),
        ...errorResponses('unauthorized'),
      },
    }),
    async (c) => c.json(await listBlocked(c.get('session').db), 200),
  );

  router.openapi(
    createRoute({
      method: 'delete',
      path: '/friends/blocked/{id}',
      tags,
      summary: '移出黑名單',
      description: '移出後可以再用邀請碼加好友（FR-FRND-18）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { params: idParamSchema },
      responses: { 204: noContent, ...errorResponses('unauthorized', 'not_found') },
    }),
    async (c) => {
      await unblockUser(c.get('session').db, c.req.valid('param').id);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/friends/invite',
      tags,
      summary: '目前有效的邀請碼',
      description: '沒有、已過期、已用過或已關閉時 invite 是 null。',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: jsonResponse(inviteResponseSchema, '邀請碼'),
        ...errorResponses('unauthorized'),
      },
    }),
    async (c) => c.json(await getInvite(c.get('session').db), 200),
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/friends/invite',
      tags,
      summary: '產生新的邀請碼',
      description: '30 分鐘內有效；舊碼立刻失效（FR-FRND-01）。',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: jsonResponse(inviteSchema, '新的邀請碼'),
        ...errorResponses('unauthorized'),
      },
    }),
    async (c) => c.json(await createInvite(c.get('session').db), 200),
  );

  router.openapi(
    createRoute({
      method: 'delete',
      path: '/friends/invite',
      tags,
      summary: '提前關閉邀請碼',
      description: '關閉後輸入這個碼一律是「無效或已過期」。',
      security: signedIn,
      middleware: [auth] as const,
      responses: { 204: noContent, ...errorResponses('unauthorized') },
    }),
    async (c) => {
      await closeInvite(c.get('session').db);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/friends/redeem',
      tags,
      summary: '輸入邀請碼成為好友',
      description:
        '成功就直接是好友（FR-FRND-02）。失敗原因：invite_invalid（無效、過期、已用過、對方封鎖了你）、invite_self、already_friend、blocked_by_me、friend_limit_reached；錯太多次回 rate_limited。',
      security: signedIn,
      middleware: [auth] as const,
      request: { body: jsonBody(redeemInviteRequestSchema) },
      responses: {
        200: jsonResponse(friendSchema, '新的好友'),
        ...errorResponses(
          'unauthorized',
          'invalid_request',
          'invite_invalid',
          'invite_self',
          'already_friend',
          'blocked_by_me',
          'friend_limit_reached',
          'rate_limited',
        ),
      },
    }),
    async (c) => c.json(await redeemInvite(c.get('session').db, c.req.valid('json').code), 200),
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/friends/uid',
      tags,
      summary: '我的好友 UID',
      description: '每人固定一組 9 碼數字，不會重複、永遠有效、可重複使用；第一次查詢時產生。',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: jsonResponse(friendUidResponseSchema, '我的 UID'),
        ...errorResponses('unauthorized'),
      },
    }),
    async (c) => c.json(await getFriendUid(c.get('session').db), 200),
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/friends/uid/lookup',
      tags,
      summary: '用 UID 預覽對方',
      description:
        '還不會送出邀請，只回對方的暱稱、造型與目前的關係。失敗原因：invite_invalid（UID 不存在、對方封鎖了你；輸錯太多次會 rate_limited）、invite_self、blocked_by_me。',
      security: signedIn,
      middleware: [auth] as const,
      request: { body: jsonBody(friendUidRequestSchema) },
      responses: {
        200: jsonResponse(uidLookupResponseSchema, '對方預覽'),
        ...errorResponses(
          'unauthorized',
          'invalid_request',
          'invite_invalid',
          'invite_self',
          'blocked_by_me',
          'rate_limited',
        ),
      },
    }),
    async (c) => c.json(await lookupFriendUid(c.get('session').db, c.req.valid('json').uid), 200),
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/friends/requests',
      tags,
      summary: '送出好友邀請',
      description:
        '對方在好友頁同意後才成為好友；對方已經邀請過你時直接成為好友（result 為 friends）。失敗原因同預覽，另有 already_friend、friend_limit_reached。',
      security: signedIn,
      middleware: [auth] as const,
      request: { body: jsonBody(friendUidRequestSchema) },
      responses: {
        200: jsonResponse(sendRequestResponseSchema, '送出結果'),
        ...errorResponses(
          'unauthorized',
          'invalid_request',
          'invite_invalid',
          'invite_self',
          'blocked_by_me',
          'rate_limited',
          'already_friend',
          'friend_limit_reached',
        ),
      },
    }),
    async (c) => c.json(await sendFriendRequest(c.get('session').db, c.req.valid('json').uid), 200),
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/friends/requests',
      tags,
      summary: '收到的好友邀請',
      description: '還沒同意或婉拒的邀請，新的在前；對方已被你放進黑名單的不列出。',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: jsonResponse(friendRequestListResponseSchema, '待回覆的邀請，新的在前'),
        ...errorResponses('unauthorized'),
      },
    }),
    async (c) => c.json(await listFriendRequests(c.get('session').db), 200),
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/friends/requests/{id}/accept',
      tags,
      summary: '同意好友邀請',
      description: '成為雙向好友；任一邊好友已滿回 friend_limit_reached。',
      security: signedIn,
      middleware: [auth] as const,
      request: { params: idParamSchema },
      responses: {
        200: jsonResponse(friendSchema, '新的好友'),
        ...errorResponses('unauthorized', 'not_found', 'friend_limit_reached'),
      },
    }),
    async (c) =>
      c.json(await acceptFriendRequest(c.get('session').db, c.req.valid('param').id), 200),
  );

  router.openapi(
    createRoute({
      method: 'delete',
      path: '/friends/requests/{id}',
      tags,
      summary: '婉拒好友邀請',
      description: '不通知對方。',
      security: signedIn,
      middleware: [auth] as const,
      request: { params: idParamSchema },
      responses: { 204: noContent, ...errorResponses('unauthorized', 'not_found') },
    }),
    async (c) => {
      await declineFriendRequest(c.get('session').db, c.req.valid('param').id);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/friends/me/display',
      tags,
      summary: '我的個人狀態設定',
      description: '還沒設定過時回預設值：全部顯示、預設順序、白天。',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: jsonResponse(profileDisplaySchema, '展示設定'),
        ...errorResponses('unauthorized'),
      },
    }),
    async (c) => c.json(await getMyDisplay(c.get('session').db), 200),
  );

  router.openapi(
    createRoute({
      method: 'put',
      path: '/friends/me/display',
      tags,
      summary: '儲存我的個人狀態設定',
      description:
        '項目齊全且不重複；徽章展示最多 5 枚且都要是自己已取得的徽章（FR-FRND-15..18）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { body: jsonBody(profileDisplaySchema) },
      responses: {
        200: jsonResponse(profileDisplaySchema, '儲存後的設定'),
        ...errorResponses('unauthorized', 'invalid_request'),
      },
    }),
    async (c) => c.json(await saveMyDisplay(c.get('session').db, c.req.valid('json')), 200),
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/friends/me/stats',
      tags,
      summary: '好友看到的我的數值',
      description: '服飾數量、徽章持有數、各運動類型的累積運動日，編輯個人狀態時預覽用。',
      security: signedIn,
      middleware: [auth] as const,
      responses: { 200: jsonResponse(myStatsSchema, '數值'), ...errorResponses('unauthorized') },
    }),
    async (c) => c.json(await getMyStats(c.get('session').db), 200),
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/friends/me/nudges/take',
      tags,
      summary: '取走還沒顯示的提醒',
      description: '提示小窗用；取走就標成已顯示。',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: jsonResponse(incomingNudgesResponseSchema, '提醒'),
        ...errorResponses('unauthorized'),
      },
    }),
    async (c) => c.json(await takeIncomingNudges(c.get('session').db), 200),
  );

  router.openapi(
    createRoute({
      method: 'delete',
      path: '/friends/{id}',
      tags,
      summary: '移除好友',
      description: '雙方都解除。',
      security: signedIn,
      middleware: [auth] as const,
      request: { params: idParamSchema },
      responses: { 204: noContent, ...errorResponses('unauthorized', 'not_found') },
    }),
    async (c) => {
      await removeFriend(c.get('session').db, c.req.valid('param').id);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/friends/{id}/block',
      tags,
      summary: '加入黑名單',
      description: '同時移除好友（FR-FRND-13）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { params: idParamSchema },
      responses: { 204: noContent, ...errorResponses('unauthorized', 'not_found') },
    }),
    async (c) => {
      await blockFriend(c.get('session').db, c.req.valid('param').id);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'put',
      path: '/friends/{id}/remark',
      tags,
      summary: '設定好友備註',
      description:
        '去前後空白後最多 20 字；空字串代表刪除（FR-FRND-11）。好友與黑名單裡的人都能設。',
      security: signedIn,
      middleware: [auth] as const,
      request: { params: idParamSchema, body: jsonBody(friendRemarkRequestSchema) },
      responses: {
        204: noContent,
        ...errorResponses('unauthorized', 'invalid_request', 'not_found'),
      },
    }),
    async (c) => {
      await setRemark(c.get('session').db, c.req.valid('param').id, c.req.valid('json').remark);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'put',
      path: '/friends/{id}/favorite',
      tags,
      summary: '標成最愛或取消',
      description: '暫定功能。',
      security: signedIn,
      middleware: [auth] as const,
      request: { params: idParamSchema, body: jsonBody(friendFavoriteRequestSchema) },
      responses: {
        204: noContent,
        ...errorResponses('unauthorized', 'invalid_request', 'not_found'),
      },
    }),
    async (c) => {
      await setFavorite(
        c.get('session').db,
        c.req.valid('param').id,
        c.req.valid('json').isFavorite,
      );
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/friends/{id}/nudge',
      tags,
      summary: '催運動',
      description:
        '一天最多提醒同一位好友一次，回 already_nudged；其他情況（含對方已運動、關閉提醒或封鎖了你）一律回 sent，不洩漏對方的狀態（FR-FRND-21）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { params: idParamSchema },
      responses: {
        200: jsonResponse(nudgeResponseSchema, '結果'),
        ...errorResponses('unauthorized', 'not_found'),
      },
    }),
    async (c) =>
      c.json({ result: await nudgeFriend(c.get('session').db, c.req.valid('param').id) }, 200),
  );

  return router;
}
