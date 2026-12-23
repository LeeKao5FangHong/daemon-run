import { describe, expect, it } from 'vitest';

import { profileSchema, updateProfileRequestSchema } from './account';

describe('dailyGoalMinutes（FR-PROF-06）', () => {
  it.each([
    [0, false],
    [32, false],
    [185, false],
    [5.5, false],
    [5, true],
    [45, true],
    [180, true],
    [null, true],
  ])('AC-PROF-06 update request accepts 5–180 in steps of 5 or null：%s', (value, ok) => {
    expect(updateProfileRequestSchema.safeParse({ dailyGoalMinutes: value }).success).toBe(ok);
  });

  it('rejects the removed weeklyGoalCount instead of ignoring it', () => {
    expect(updateProfileRequestSchema.safeParse({ weeklyGoalCount: 4 }).success).toBe(false);
  });

  it('AC-PROF-06 profile response has dailyGoalMinutes and no weeklyGoalCount', () => {
    expect(profileSchema.shape).toHaveProperty('dailyGoalMinutes');
    expect(profileSchema.shape).not.toHaveProperty('weeklyGoalCount');
  });
});

describe('更新個人資料的暱稱上限（#215，暫定 20 字）', () => {
  it.each([
    ['剛好 20 字', '字'.repeat(20), true],
    ['21 字', '字'.repeat(21), false],
    ['20 個 emoji 以 20 字計', '😀'.repeat(20), true],
    ['只有空白', '   ', false],
  ])('rejects a nickname over 20 characters and accepts exactly 20：%s', (_, nickname, ok) => {
    expect(updateProfileRequestSchema.safeParse({ nickname }).success).toBe(ok);
  });
});
