import { afterEach, describe, expect, it, vi } from 'vitest';

import { httpFriendApi } from './api.http';
import { FriendError } from './errors';

const ID = '00000000-0000-4000-8000-000000000001';

function respond(status: number, body?: unknown) {
  const fetchMock = vi
    .fn()
    .mockResolvedValue(new Response(body === undefined ? null : JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const call = (fetchMock: ReturnType<typeof respond>) => {
  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  return { url, method: init.method, body: init.body ? JSON.parse(String(init.body)) : undefined };
};

afterEach(() => vi.unstubAllGlobals());

describe('httpFriendApi', () => {
  it('邀請碼：產生、查詢、關閉', async () => {
    const invite = { code: 'ABCDEFGH', expiresAt: 1_700_000_000_000 };

    let fetchMock = respond(200, invite);
    expect(await httpFriendApi.createInvite()).toEqual(invite);
    expect(call(fetchMock)).toMatchObject({ url: '/api/v1/friends/invite', method: 'POST' });

    fetchMock = respond(200, { invite: null });
    expect(await httpFriendApi.getInvite()).toBeNull();

    fetchMock = respond(204);
    await httpFriendApi.closeInvite();
    expect(call(fetchMock)).toMatchObject({ url: '/api/v1/friends/invite', method: 'DELETE' });
  });

  it('UID：取得、預覽對方', async () => {
    let fetchMock = respond(200, { uid: '123456789' });
    expect(await httpFriendApi.getUid()).toBe('123456789');
    expect(call(fetchMock)).toMatchObject({ url: '/api/v1/friends/uid', method: 'GET' });

    const look = {
      colorId: 'sky',
      faceId: null,
      hatId: null,
      accessoryId: null,
      sockId: null,
      specialId: null,
    };
    fetchMock = respond(200, { preview: { name: '小明', look }, relation: 'none' });
    expect(await httpFriendApi.lookupUid('123456789')).toEqual({
      preview: { name: '小明', look },
      relation: 'none',
    });
    expect(call(fetchMock)).toMatchObject({
      url: '/api/v1/friends/uid/lookup',
      method: 'POST',
      body: { uid: '123456789' },
    });
  });

  it('好友邀請：送出、列表、同意、婉拒', async () => {
    let fetchMock = respond(200, { result: 'requested' });
    expect(await httpFriendApi.sendRequest('123456789')).toBe('requested');
    expect(call(fetchMock)).toMatchObject({
      url: '/api/v1/friends/requests',
      method: 'POST',
      body: { uid: '123456789' },
    });

    const look = { colorId: 'sky', faceId: null, hatId: null, accessoryId: null };
    fetchMock = respond(200, {
      items: [{ id: ID, fromName: '小明', fromLook: look, createdAt: 1 }],
    });
    expect(await httpFriendApi.listRequests()).toHaveLength(1);
    expect(call(fetchMock)).toMatchObject({ url: '/api/v1/friends/requests', method: 'GET' });

    fetchMock = respond(204);
    await httpFriendApi.declineRequest(ID);
    expect(call(fetchMock)).toMatchObject({
      url: `/api/v1/friends/requests/${ID}`,
      method: 'DELETE',
    });

    fetchMock = respond(404, { error: { code: 'not_found' } });
    await expect(httpFriendApi.acceptRequest(ID)).rejects.toMatchObject({ code: 'not_found' });
    expect(call(fetchMock)).toMatchObject({
      url: `/api/v1/friends/requests/${ID}/accept`,
      method: 'POST',
    });
  });

  it('UID 預覽失敗：後端的錯誤代碼對應成畫面用的原因', async () => {
    respond(422, { error: { code: 'invite_invalid' } });
    await expect(httpFriendApi.lookupUid('123456789')).rejects.toMatchObject({ code: 'invalid' });
    respond(429, { error: { code: 'rate_limited' } });
    await expect(httpFriendApi.sendRequest('123456789')).rejects.toMatchObject({
      code: 'rate_limited',
    });
  });

  it('輸入邀請碼失敗：後端的錯誤代碼對應成畫面用的原因', async () => {
    const cases = [
      ['invite_invalid', 422, 'invalid'],
      ['invite_self', 422, 'self'],
      ['already_friend', 409, 'already_friend'],
      ['blocked_by_me', 409, 'blocked_by_me'],
      ['friend_limit_reached', 409, 'full'],
    ] as const;
    for (const [apiCode, status, reason] of cases) {
      respond(status, { error: { code: apiCode } });
      await expect(httpFriendApi.redeemInvite('ABCDEFGH')).rejects.toMatchObject({
        name: FriendError.name,
        code: reason,
      });
    }
  });

  it('輸入邀請碼太多次：回報輸入次數太多（暫時鎖住）', async () => {
    respond(429, { error: { code: 'rate_limited' } });
    const error = await httpFriendApi.redeemInvite('ABCDEFGH').catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(FriendError);
    expect(error).toMatchObject({ code: 'rate_limited' });
  });

  it('備註：送到 PUT /friends/{id}/remark；太長時是 remark_too_long', async () => {
    let fetchMock = respond(204);
    await httpFriendApi.saveRemark(ID, '跑步夥伴');
    expect(call(fetchMock)).toEqual({
      url: `/api/v1/friends/${ID}/remark`,
      method: 'PUT',
      body: { remark: '跑步夥伴' },
    });

    fetchMock = respond(400, { error: { code: 'invalid_request' } });
    await expect(httpFriendApi.saveRemark(ID, '長'.repeat(21))).rejects.toMatchObject({
      code: 'remark_too_long',
    });
  });

  it('找不到的好友是 not_found', async () => {
    respond(404, { error: { code: 'not_found' } });
    await expect(httpFriendApi.removeFriend(ID)).rejects.toMatchObject({ code: 'not_found' });
  });

  it('催運動回傳 sent 或 already_nudged', async () => {
    const fetchMock = respond(200, { result: 'already_nudged' });
    expect(await httpFriendApi.nudge(ID)).toBe('already_nudged');
    expect(call(fetchMock)).toMatchObject({ url: `/api/v1/friends/${ID}/nudge`, method: 'POST' });
  });

  it('列表只取 items', async () => {
    respond(200, { items: [] });
    expect(await httpFriendApi.listFriends()).toEqual([]);
    respond(200, { items: [] });
    expect(await httpFriendApi.listBlocked()).toEqual([]);
    respond(200, { items: [] });
    expect(await httpFriendApi.takeIncomingNudges()).toEqual([]);
  });
});
