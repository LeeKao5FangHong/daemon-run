// 4.1、4.2：資料權限。以前端金鑰登入的 session 查詢，驗證 RLS 與 internal schema 的隔離。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type SeededData, seedUserData } from './helpers/fixtures.ts';
import { createTestUser, type TestUser } from './helpers/testUser.ts';

// 每張表用來篩選擁有者的欄位
const userTables: [table: string, ownerColumn: string][] = [
  ['profiles', 'id'],
  ['activities', 'user_id'],
  ['activity_tracks', 'user_id'],
  ['effort_snapshots', 'user_id'],
  ['segments', 'user_id'],
  ['activity_edits', 'user_id'],
  ['daily_summaries', 'user_id'],
  ['notifications', 'user_id'],
  ['notification_prefs', 'user_id'],
  ['user_badges', 'user_id'],
  ['tags', 'user_id'],
  ['activity_tags', 'user_id'],
  // 改目標時由 profiles 的 trigger 寫入（seedUserData 改過一次目標）
  ['weekly_goal_changes', 'user_id'],
  ['daily_goal_changes', 'user_id'],
];

let accountA: TestUser;
let accountB: TestUser;
let seededB: SeededData;

beforeAll(async () => {
  accountA = await createTestUser();
  accountB = await createTestUser();
  seededB = await seedUserData(accountB.id);
});

afterAll(async () => {
  await seededB?.cleanup();
  await accountA?.cleanup();
  await accountB?.cleanup();
});

describe("AC-DTL-04 account A cannot read account B's data", () => {
  it.each(userTables)('%s', async (table, ownerColumn) => {
    // 對照組：B 自己讀得到，確認資料確實存在
    const own = await accountB.client.from(table).select('*').eq(ownerColumn, accountB.id);
    expect(own.error).toBeNull();
    expect(own.data).toHaveLength(1);

    const other = await accountA.client.from(table).select('*').eq(ownerColumn, accountB.id);
    expect(other.error).toBeNull();
    expect(other.data).toHaveLength(0);
  });

  it('the password reset code table is not readable with frontend credentials', async () => {
    const { data, error } = await accountA.client.from('password_reset_codes').select('*');

    expect(data ?? []).toHaveLength(0);
    expect(error?.code).toBe('42501');
  });

  it("selecting B's activity by id returns zero rows without an error", async () => {
    const { data, error } = await accountA.client
      .from('activities')
      .select('*')
      .eq('id', seededB.activityId)
      .maybeSingle();

    expect(error).toBeNull();
    expect(data).toBeNull();
  });
});

describe('AC-EFF-05 frontend credentials cannot read effort values', () => {
  const forbiddenColumns: [table: string, columns: string[]][] = [
    ['activities', ['effort']],
    [
      'effort_snapshots',
      ['effort_from_segments', 'ascent_bonus', 'effort_raw', 'daily_effort_before', 'effort_final'],
    ],
    ['segments', ['coef', 'effort']],
    ['daily_summaries', ['effort_raw', 'effort_counted']],
  ];

  it.each(forbiddenColumns)('%s returns no effort column', async (table, columns) => {
    const { data, error } = await accountB.client.from(table).select('*');

    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    const returned = Object.keys(data![0]);
    for (const column of columns) expect(returned).not.toContain(column);
  });

  it('selecting effort from activities fails', async () => {
    const { data, error } = await accountB.client.from('activities').select('effort');

    expect(data).toBeNull();
    // 42703：欄位不存在
    expect(error?.code).toBe('42703');
  });

  it.each([
    'activity_efforts',
    'snapshot_efforts',
    'segment_efforts',
    'daily_effort_summaries',
    'param_sets',
  ])('internal.%s cannot be queried', async (table) => {
    const { data, error } = await accountB.client.schema('internal').from(table).select('*');

    expect(data).toBeNull();
    // internal 不在 API 開放的 schema 清單，PostgREST 直接拒絕（PGRST106）
    expect(error).not.toBeNull();
  });
});
