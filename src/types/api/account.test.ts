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

  it.each([
    [1, true],
    [7, true],
    [0, false],
    [8, false],
    [2.5, false],
  ])('FR-PROF-07 weeklyGoalCount %s accepted: %s', (value, ok) => {
    expect(updateProfileRequestSchema.safeParse({ weeklyGoalCount: value }).success).toBe(ok);
  });

  it('FR-PROF-08 profile response has the goals in effect and the pending changes', () => {
    expect(profileSchema.shape).toHaveProperty('dailyGoalMinutes');
    expect(profileSchema.shape).toHaveProperty('weeklyGoalCount');
    expect(profileSchema.shape).toHaveProperty('pendingDailyGoal');
    expect(profileSchema.shape).toHaveProperty('pendingWeeklyGoal');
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
