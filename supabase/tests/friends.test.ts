// 好友系統（#228；09-friend/friend.md）：邀請碼、好友關係、黑名單、備註與最愛、展示設定、催運動。
// 連 dev 專案（或 --mode verify 的驗證用專案）；每個測試建立自己的帳號，結束時刪除。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { callApi } from './helpers/api.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();

let alice: TestUser;
let bob: TestUser;
let carol: TestUser;

async function insertProfile(user: TestUser, nickname: string) {
  const { error } = await admin.from('profiles').insert({
    id: user.id,
    nickname,
    weight_kg: 60,
    timezone: 'Asia/Taipei',
  });
  if (error) throw error;
}

// 好友上限測試要很多帳號：只用 admin API 建立、不登入（登入會用掉 Auth 的頻率限制額度），小批次進行
async function createBareUsers(count: number): Promise<string[]> {
  const ids: string[] = [];
  for (let start = 0; start < count; start += 7) {
    const batch = await Promise.all(
      Array.from({ length: Math.min(7, count - start) }, async () => {
        const { data, error } = await admin.auth.admin.createUser({
          email: `test-${crypto.randomUUID()}@example.com`,
          password: crypto.randomUUID(),
          email_confirm: true,
        });
        if (error) throw error;
        return data.user.id;
      }),
    );
    ids.push(...batch);
  }
  return ids;
}

async function deleteBareUsers(ids: string[]) {
  for (let start = 0; start < ids.length; start += 7) {
    await Promise.all(
      ids.slice(start, start + 7).map(async (id) => {
        const { error } = await admin.auth.admin.deleteUser(id);
        if (error) throw error;
      }),
    );
  }
}

interface FriendCard {
  id: string;
  name: string;
  remark: string | null;
  items: string[];
  lastSeen: string;
  isFavorite: boolean;
  isNudgedToday: boolean;
  badgeCount?: number;
  activeDays?: number;
  outfitCount?: number;
  look: {
    colorId: string;
    faceId: string | null;
    hatId: string | null;
    accessoryId: string | null;
  };
  showcaseBadgeIds?: string[];
}

const list = async (user: TestUser) =>
  (await callApi<{ items: FriendCard[] }>('GET /friends', { user })).body.items;

/** a 產生邀請碼，b 輸入，兩人成為好友 */
async function befriend(a: TestUser, b: TestUser) {
  const invite = await callApi<{ code: string }>('POST /friends/invite', { user: a });
  const redeemed = await callApi('POST /friends/redeem', {
    user: b,
    body: { code: invite.body.code },
  });
  expect(redeemed.status).toBe(200);
}

async function resetFriends() {
  for (const user of [alice, bob, carol]) {
    await admin.from('friendships').delete().eq('user_id', user.id);
    await admin.from('friend_blocks').delete().eq('user_id', user.id);
    await admin.from('friend_nudges').delete().eq('from_user_id', user.id);
    await admin.schema('internal').from('friend_invites').delete().eq('user_id', user.id);
    await admin.schema('internal').from('friend_invite_attempts').delete().eq('user_id', user.id);
  }
}

beforeAll(async () => {
  [alice, bob, carol] = await Promise.all([createTestUser(), createTestUser(), createTestUser()]);
  await Promise.all([
    insertProfile(alice, '小愛'),
    insertProfile(bob, '小波'),
    insertProfile(carol, '小蘿'),
  ]);
});

afterAll(async () => {
  await Promise.all([alice?.cleanup(), bob?.cleanup(), carol?.cleanup()]);
});

describe('邀請碼與加好友（FR-FRND-01..06）', () => {
  it('產生 8 碼、30 分鐘有效；再產生一組，舊碼失效', async () => {
    await resetFriends();
    const first = await callApi<{ code: string; expiresAt: number }>('POST /friends/invite', {
      user: alice,
    });
    expect(first.body.code).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);
    expect(first.body.expiresAt - Date.now()).toBeGreaterThan(29 * 60 * 1000);
    // 資料庫與這台電腦的時鐘可能差幾毫秒，留 5 秒容許
    expect(first.body.expiresAt - Date.now()).toBeLessThanOrEqual(30 * 60 * 1000 + 5000);

    const second = await callApi<{ code: string }>('POST /friends/invite', { user: alice });
    const current = await callApi<{ invite: { code: string } | null }>('GET /friends/invite', {
      user: alice,
    });
    expect(current.body.invite?.code).toBe(second.body.code);

    const old = await callApi<{ error: { code: string } }>('POST /friends/redeem', {
      user: bob,
      body: { code: first.body.code },
    });
    expect(old.body.error.code).toBe('invite_invalid');
  });

  it('輸入對方的碼就成為好友，雙方都看得到；碼只能用一次', async () => {
    await resetFriends();
    await befriend(alice, bob);

    expect((await list(alice)).map((item) => item.name)).toEqual(['小波']);
    expect((await list(bob)).map((item) => item.name)).toEqual(['小愛']);

    const invite = await callApi('GET /friends/invite', { user: alice });
    expect(invite.body).toEqual({ invite: null });
  });

  it('提前關閉的碼無效', async () => {
    await resetFriends();
    const invite = await callApi<{ code: string }>('POST /friends/invite', { user: alice });
    expect((await callApi('DELETE /friends/invite', { user: alice })).status).toBe(204);

    const result = await callApi<{ error: { code: string } }>('POST /friends/redeem', {
      user: bob,
      body: { code: invite.body.code },
    });
    expect(result.status).toBe(422);
    expect(result.body.error.code).toBe('invite_invalid');
  });

  it('失敗原因：自己的碼、已是好友、已封鎖', async () => {
    await resetFriends();
    const mine = await callApi<{ code: string }>('POST /friends/invite', { user: alice });
    const self = await callApi<{ error: { code: string } }>('POST /friends/redeem', {
      user: alice,
      body: { code: mine.body.code },
    });
    expect(self.body.error.code).toBe('invite_self');

    await befriend(alice, bob);
    const again = await callApi<{ code: string }>('POST /friends/invite', { user: alice });
    const already = await callApi<{ error: { code: string } }>('POST /friends/redeem', {
      user: bob,
      body: { code: again.body.code },
    });
    expect(already.status).toBe(409);
    expect(already.body.error.code).toBe('already_friend');

    // bob 把 alice 加入黑名單後，再用她的碼：要先移出
    await callApi(`POST /friends/${alice.id}/block`, { user: bob });
    const blocked = await callApi<{ error: { code: string } }>('POST /friends/redeem', {
      user: bob,
      body: { code: again.body.code },
    });
    expect(blocked.body.error.code).toBe('blocked_by_me');
  });

  it('對方把我封鎖時，我輸入他的碼只會得到「無效」，不洩漏他的狀態', async () => {
    await resetFriends();
    await befriend(alice, bob);
    await callApi(`POST /friends/${bob.id}/block`, { user: alice });
    const invite = await callApi<{ code: string }>('POST /friends/invite', { user: alice });

    const result = await callApi<{ error: { code: string } }>('POST /friends/redeem', {
      user: bob,
      body: { code: invite.body.code },
    });
    expect(result.body.error.code).toBe('invite_invalid');
  });

  it('輸錯 5 次後暫時不能再試（防暴力猜碼）', async () => {
    // 錯誤次數的紀錄不會被 resetFriends 清掉，用專屬的帳號，避免影響後面用 carol 的測試
    const guesser = await createTestUser();
    try {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const wrong = await callApi<{ error: { code: string } }>('POST /friends/redeem', {
          user: guesser,
          body: { code: 'ZZZZZZZZ' },
        });
        expect(wrong.body.error.code).toBe('invite_invalid');
      }
      const locked = await callApi<{ error: { code: string } }>('POST /friends/redeem', {
        user: guesser,
        body: { code: 'ZZZZZZZZ' },
      });
      expect(locked.status).toBe(429);
      expect(locked.body.error.code).toBe('rate_limited');
    } finally {
      await guesser.cleanup();
    }
  });

  it('任一方好友滿 50 位時加不了', async () => {
    await resetFriends();
    // alice 先有 49 位好友（直接寫資料表，省去一個個產生邀請碼），再加 bob 就滿 50 位
    const created = await createBareUsers(49);
    try {
      await admin
        .from('friendships')
        .insert(created.map((id) => ({ user_id: alice.id, friend_id: id })));
      await befriend(alice, bob); // 第 50 位
      const invite = await callApi<{ code: string }>('POST /friends/invite', { user: alice });
      const full = await callApi<{ error: { code: string } }>('POST /friends/redeem', {
        user: carol,
        body: { code: invite.body.code },
      });
      expect(full.status).toBe(409);
      expect(full.body.error.code).toBe('friend_limit_reached');
    } finally {
      await deleteBareUsers(created);
    }
  }, 120_000);
});

describe('好友、黑名單、備註與最愛', () => {
  it('移除好友雙方都解除', async () => {
    await resetFriends();
    await befriend(alice, bob);
    expect((await callApi(`DELETE /friends/${bob.id}`, { user: alice })).status).toBe(204);
    expect(await list(alice)).toEqual([]);
    expect(await list(bob)).toEqual([]);
    expect((await callApi(`DELETE /friends/${bob.id}`, { user: alice })).status).toBe(404);
  });

  it('加入黑名單同時移除好友，備註跟著帶過去；移出後可以再加', async () => {
    await resetFriends();
    await befriend(alice, bob);
    await callApi(`PUT /friends/${bob.id}/remark`, { user: alice, body: { remark: '跑步夥伴' } });

    expect((await callApi(`POST /friends/${bob.id}/block`, { user: alice })).status).toBe(204);
    expect(await list(alice)).toEqual([]);
    expect(await list(bob)).toEqual([]);

    const blocked = await callApi<{ items: { id: string; name: string; remark: string | null }[] }>(
      'GET /friends/blocked',
      { user: alice },
    );
    expect(blocked.body.items).toEqual([
      expect.objectContaining({ id: bob.id, name: '小波', remark: '跑步夥伴' }),
    ]);

    expect((await callApi(`DELETE /friends/blocked/${bob.id}`, { user: alice })).status).toBe(204);
    const invite = await callApi<{ code: string }>('POST /friends/invite', { user: bob });
    const redeemed = await callApi('POST /friends/redeem', {
      user: alice,
      body: { code: invite.body.code },
    });
    expect(redeemed.status).toBe(200);
  });

  it('備註：去前後空白、最多 20 字、空字串刪除；只有自己看得到', async () => {
    await resetFriends();
    await befriend(alice, bob);

    await callApi(`PUT /friends/${bob.id}/remark`, { user: alice, body: { remark: '  阿波  ' } });
    expect((await list(alice))[0]!.remark).toBe('阿波');
    expect((await list(bob))[0]!.remark).toBeNull();

    const tooLong = await callApi(`PUT /friends/${bob.id}/remark`, {
      user: alice,
      body: { remark: '一'.repeat(21) },
    });
    expect(tooLong.status).toBe(400);

    await callApi(`PUT /friends/${bob.id}/remark`, { user: alice, body: { remark: '' } });
    expect((await list(alice))[0]!.remark).toBeNull();
  });

  it('最愛只有自己看得到', async () => {
    await resetFriends();
    await befriend(alice, bob);
    await callApi(`PUT /friends/${bob.id}/favorite`, { user: alice, body: { isFavorite: true } });
    expect((await list(alice))[0]!.isFavorite).toBe(true);
    expect((await list(bob))[0]!.isFavorite).toBe(false);
  });

  it('不是好友的人不能設定備註、最愛或催運動', async () => {
    await resetFriends();
    expect(
      (await callApi(`PUT /friends/${bob.id}/remark`, { user: alice, body: { remark: 'x' } }))
        .status,
    ).toBe(404);
    expect(
      (
        await callApi(`PUT /friends/${bob.id}/favorite`, {
          user: alice,
          body: { isFavorite: true },
        })
      ).status,
    ).toBe(404);
    expect((await callApi(`POST /friends/${bob.id}/nudge`, { user: alice })).status).toBe(404);
  });

  it('沒登入不能用', async () => {
    expect((await callApi('GET /friends')).status).toBe(401);
    // POST 一律要帶 X-Requested-With（否則在檢查登入前就被當成跨站請求擋下，回 403）
    expect(
      (
        await callApi('POST /friends/redeem', {
          body: { code: 'ABCDEFGH' },
          headers: { 'X-Requested-With': 'daemon-run' },
        })
      ).status,
    ).toBe(401);
  });
});

describe('展示設定與別人看到的內容（FR-FRND-08..18、NFR-FRND-01）', () => {
  it('預設全部顯示；只回上線區間，不回確切時間', async () => {
    await resetFriends();
    await befriend(alice, bob);
    const card = (await list(alice))[0]!;
    expect(card.items).toEqual(['character', 'outfits', 'badges', 'badgeShowcase', 'activeDays']);
    expect(card.lastSeen).toMatch(/^(today|within3days|longAgo|never)$/);
    expect(JSON.stringify(card)).not.toMatch(/last_?seen_?at|lastSeenAt/i);
  });

  it('上線區間：剛用過是 today，沒用過是 never', async () => {
    await resetFriends();
    await befriend(alice, bob);
    await admin.from('profiles').update({ last_seen_at: null }).eq('id', bob.id);
    expect((await list(alice))[0]!.lastSeen).toBe('never');

    // 任何登入後的請求都會更新最後上線時間（只有 bob 自己打 API 才算）
    await callApi('GET /friends', { user: bob });
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect((await list(alice))[0]!.lastSeen).toBe('today');

    await admin
      .from('profiles')
      .update({ last_seen_at: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString() })
      .eq('id', bob.id);
    expect((await list(alice))[0]!.lastSeen).toBe('within3days');
    await admin
      .from('profiles')
      .update({ last_seen_at: new Date(Date.now() - 10 * 24 * 3600 * 1000).toISOString() })
      .eq('id', bob.id);
    expect((await list(alice))[0]!.lastSeen).toBe('longAgo');
  });

  it('隱藏的項目不回傳數值，順序依對方排的', async () => {
    await resetFriends();
    await befriend(alice, bob);
    const saved = await callApi('PUT /friends/me/display', {
      user: bob,
      body: {
        activityType: 'run',
        period: 'night',
        showcaseBadgeIds: [],
        items: [
          { key: 'activeDays', visible: true },
          { key: 'character', visible: true },
          { key: 'outfits', visible: false },
          { key: 'badges', visible: false },
          { key: 'badgeShowcase', visible: false },
        ],
      },
    });
    expect(saved.status).toBe(200);

    const card = (await list(alice))[0]!;
    expect(card.items).toEqual(['activeDays', 'character']);
    expect(card.activeDays).toBe(0);
    expect(card).not.toHaveProperty('badgeCount');
    expect(card).not.toHaveProperty('outfitCount');
    expect(card).not.toHaveProperty('showcaseBadgeIds');
  });

  it('儲存時驗證：項目要齊全不重複、徽章展示要是自己已取得的', async () => {
    const items = [
      { key: 'character', visible: true },
      { key: 'outfits', visible: true },
      { key: 'badges', visible: true },
      { key: 'badgeShowcase', visible: true },
      { key: 'activeDays', visible: true },
    ];
    const duplicate = await callApi('PUT /friends/me/display', {
      user: alice,
      body: {
        activityType: 'walk',
        period: 'day',
        showcaseBadgeIds: [],
        items: [items[0], items[0], items[2], items[3], items[4]],
      },
    });
    expect(duplicate.status).toBe(400);

    // 沒取得的徽章（隨機 id）不能展示
    const notEarned = await callApi('PUT /friends/me/display', {
      user: alice,
      body: {
        activityType: 'walk',
        period: 'day',
        showcaseBadgeIds: [crypto.randomUUID()],
        items,
      },
    });
    expect(notEarned.status).toBe(400);

    const tooMany = await callApi('PUT /friends/me/display', {
      user: alice,
      body: {
        activityType: 'walk',
        period: 'day',
        showcaseBadgeIds: Array.from({ length: 6 }, () => crypto.randomUUID()),
        items,
      },
    });
    expect(tooMany.status).toBe(400);
  });

  it('我的數值預覽', async () => {
    const stats = await callApi<{
      outfitCount: number;
      badgeCount: number;
      activeDays: { walk: number; run: number; ride: number };
    }>('GET /friends/me/stats', { user: alice });
    expect(stats.status).toBe(200);
    expect(stats.body.activeDays).toEqual({ walk: 0, run: 0, ride: 0 });
  });

  it('造型與服裝數量讀角色系統的資料；沒存過造型是預設色、不佩戴', async () => {
    await resetFriends();
    // 前面的測試改過 bob 的展示設定，這裡回到預設（全部顯示）
    await admin.from('friend_display_settings').delete().eq('user_id', bob.id);
    await befriend(alice, bob);
    const empty = (await list(alice))[0]!;
    expect(empty.look).toEqual({
      colorId: 'default',
      faceId: null,
      hatId: null,
      accessoryId: null,
      sockId: null,
      specialId: null,
    });
    expect(empty.outfitCount).toBe(0);

    // bob 擁有兩件服飾並戴上（直接寫資料表，省去購買流程）
    await admin.from('user_accessories').insert([
      { user_id: bob.id, accessory_id: 'cap', source: 'purchase' },
      { user_id: bob.id, accessory_id: 'sunglasses', source: 'purchase' },
    ]);
    await admin
      .from('character_looks')
      .upsert({ user_id: bob.id, color_id: 'default', face_id: 'sunglasses', hat_id: 'cap' });
    try {
      const card = (await list(alice))[0]!;
      expect(card.look).toEqual({
        colorId: 'default',
        faceId: 'sunglasses',
        hatId: 'cap',
        accessoryId: null,
        sockId: null,
        specialId: null,
      });
      expect(card.outfitCount).toBe(2);

      const own = await callApi<{ outfitCount: number }>('GET /friends/me/stats', { user: bob });
      expect(own.body.outfitCount).toBe(2);
    } finally {
      await admin.from('character_looks').delete().eq('user_id', bob.id);
      await admin.from('user_accessories').delete().eq('user_id', bob.id);
    }
  });
});

describe('催運動（FR-FRND-19..21）', () => {
  it('一天一次；被催的人收到通知與提示小窗，取走後不會再出現', async () => {
    await resetFriends();
    await admin.from('notifications').delete().eq('user_id', bob.id);
    await befriend(alice, bob);

    const first = await callApi<{ result: string }>(`POST /friends/${bob.id}/nudge`, {
      user: alice,
    });
    expect(first.body.result).toBe('sent');
    expect((await list(alice))[0]!.isNudgedToday).toBe(true);
    const second = await callApi<{ result: string }>(`POST /friends/${bob.id}/nudge`, {
      user: alice,
    });
    expect(second.body.result).toBe('already_nudged');

    const notifications = await admin
      .from('notifications')
      .select('type, body, channels')
      .eq('user_id', bob.id);
    expect(notifications.data).toEqual([
      { type: 'friend_nudge', body: '小愛 提醒你去運動！', channels: ['in_app'] },
    ]);

    const taken = await callApi<{ items: { fromName: string; fromRemark: string | null }[] }>(
      'POST /friends/me/nudges/take',
      {
        user: bob,
      },
    );
    expect(taken.body.items.map((item) => [item.fromName, item.fromRemark])).toEqual([
      ['小愛', null],
    ]);
    const again = await callApi<{ items: unknown[] }>('POST /friends/me/nudges/take', {
      user: bob,
    });
    expect(again.body.items).toEqual([]);
  });

  it('通知文案用對方替我取的備註', async () => {
    await resetFriends();
    await admin.from('notifications').delete().eq('user_id', bob.id);
    await befriend(alice, bob);
    await callApi(`PUT /friends/${alice.id}/remark`, { user: bob, body: { remark: '愛姐' } });

    await callApi(`POST /friends/${bob.id}/nudge`, { user: alice });
    const notifications = await admin.from('notifications').select('body').eq('user_id', bob.id);
    expect(notifications.data).toEqual([{ body: '愛姐提醒你去運動！' }]);
  });

  it('對方封鎖了我、關了提醒時，我仍然看到 sent，但對方不會收到', async () => {
    await resetFriends();
    await admin.from('notifications').delete().eq('user_id', bob.id);
    await befriend(alice, bob);

    await admin
      .from('notification_prefs')
      .upsert({ user_id: bob.id, type_prefs: { friend_nudge: { enabled: false } } });
    const result = await callApi<{ result: string }>(`POST /friends/${bob.id}/nudge`, {
      user: alice,
    });
    expect(result.body.result).toBe('sent');

    const notifications = await admin.from('notifications').select('id').eq('user_id', bob.id);
    expect(notifications.data).toEqual([]);
    const taken = await callApi<{ items: unknown[] }>('POST /friends/me/nudges/take', {
      user: bob,
    });
    expect(taken.body.items).toEqual([]);

    await admin.from('notification_prefs').delete().eq('user_id', bob.id);
  });
});

describe('權限（NFR-FRND-02、03）', () => {
  it('前端金鑰不能直接讀寫好友相關資料表', async () => {
    await resetFriends();
    await befriend(alice, bob);
    for (const table of [
      'friendships',
      'friend_blocks',
      'friend_display_settings',
      'friend_nudges',
    ]) {
      const read = await alice.client.from(table).select('*');
      expect(read.data ?? []).toEqual([]);
      const write = await alice.client.from(table).insert({ user_id: alice.id });
      expect(write.error).not.toBeNull();
    }
  });

  it('不能直接呼叫內部輔助函式', async () => {
    const result = await alice.client.schema('internal').rpc('friend_card', {
      p_viewer: alice.id,
      p_target: bob.id,
    });
    expect(result.error).not.toBeNull();
  });
});
