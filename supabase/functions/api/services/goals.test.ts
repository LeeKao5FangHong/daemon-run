import { describe, expect, it } from 'vitest';

import { resolveGoals } from './goals.ts';

// 規格範例的日期：2026-12-18 是週五，本週一 2026-12-14、下週一 2026-12-21
const TODAY = '2026-12-18';

describe('resolveGoals', () => {
  it('AC-PROF-07 沒有任何變更紀錄：每日目標未設定、每週目標 1，沒有待生效', () => {
    expect(resolveGoals({ daily: [], weekly: [] }, TODAY)).toEqual({
      dailyGoalMinutes: null,
      weeklyGoalCount: 1,
      pendingDailyGoal: null,
      pendingWeeklyGoal: null,
      isFirstDailyGoal: true,
      isFirstWeeklyGoal: true,
    });
  });

  it('有變更紀錄就不是第一次：每日、每週各自判斷', () => {
    const goals = resolveGoals(
      { daily: [{ minutes: null, effectiveFrom: TODAY }], weekly: [] },
      TODAY,
    );
    // 取消過每日目標，雖然目前沒有目標，下一次設定仍要隔天生效
    expect(goals).toMatchObject({
      dailyGoalMinutes: null,
      isFirstDailyGoal: false,
      isFirstWeeklyGoal: true,
    });
  });

  it('AC-PROF-06 今天生效的第一次設定就是目前的每日目標', () => {
    const goals = resolveGoals(
      { daily: [{ minutes: 30, effectiveFrom: TODAY }], weekly: [] },
      TODAY,
    );
    expect(goals).toMatchObject({ dailyGoalMinutes: 30, pendingDailyGoal: null });
  });

  it('AC-PROF-05 明天生效的修改是待生效，今天仍用舊值', () => {
    const goals = resolveGoals(
      {
        daily: [
          { minutes: 30, effectiveFrom: '2026-12-10' },
          { minutes: 45, effectiveFrom: '2026-12-19' },
        ],
        weekly: [],
      },
      TODAY,
    );
    expect(goals).toMatchObject({
      dailyGoalMinutes: 30,
      pendingDailyGoal: { minutes: 45, effectiveFrom: '2026-12-19' },
    });
  });

  it('AC-PROF-10 待生效的取消回傳 minutes null', () => {
    const goals = resolveGoals(
      {
        daily: [
          { minutes: 30, effectiveFrom: '2026-12-10' },
          { minutes: null, effectiveFrom: '2026-12-19' },
        ],
        weekly: [],
      },
      TODAY,
    );
    expect(goals).toMatchObject({
      dailyGoalMinutes: 30,
      pendingDailyGoal: { minutes: null, effectiveFrom: '2026-12-19' },
    });
  });

  it('AC-PROF-12 取消已生效後重新設定：目前未設定，新值待生效', () => {
    const goals = resolveGoals(
      {
        daily: [
          { minutes: 30, effectiveFrom: '2026-01-01' },
          { minutes: null, effectiveFrom: '2026-01-02' },
          { minutes: 20, effectiveFrom: '2026-12-19' },
        ],
        weekly: [],
      },
      TODAY,
    );
    expect(goals).toMatchObject({
      dailyGoalMinutes: null,
      pendingDailyGoal: { minutes: 20, effectiveFrom: '2026-12-19' },
    });
  });

  it('待生效的值和目前一樣時不算待生效', () => {
    const goals = resolveGoals(
      {
        daily: [
          { minutes: 30, effectiveFrom: '2026-12-10' },
          { minutes: 30, effectiveFrom: '2026-12-19' },
        ],
        weekly: [
          { count: 3, effectiveFrom: '2026-12-07' },
          { count: 3, effectiveFrom: '2026-12-21' },
        ],
      },
      TODAY,
    );
    expect(goals).toMatchObject({ pendingDailyGoal: null, pendingWeeklyGoal: null });
  });

  it('AC-PROF-08 本週一生效的第一次修改就是目前的每週目標', () => {
    const goals = resolveGoals(
      { daily: [], weekly: [{ count: 3, effectiveFrom: '2026-12-14' }] },
      TODAY,
    );
    expect(goals).toMatchObject({ weeklyGoalCount: 3, pendingWeeklyGoal: null });
  });

  it('AC-PROF-09 下週一生效的修改是待生效，本週仍用舊值', () => {
    const goals = resolveGoals(
      {
        daily: [],
        weekly: [
          { count: 3, effectiveFrom: '2026-12-07' },
          { count: 5, effectiveFrom: '2026-12-21' },
        ],
      },
      TODAY,
    );
    expect(goals).toMatchObject({
      weeklyGoalCount: 3,
      pendingWeeklyGoal: { count: 5, effectiveFrom: '2026-12-21' },
    });
  });

  it('週日仍屬於本週：下週一生效的修改還沒生效', () => {
    const goals = resolveGoals(
      {
        daily: [],
        weekly: [
          { count: 3, effectiveFrom: '2026-12-14' },
          { count: 5, effectiveFrom: '2026-12-21' },
        ],
      },
      '2026-12-20',
    );
    expect(goals).toMatchObject({ weeklyGoalCount: 3 });
    expect(
      resolveGoals(
        { daily: [], weekly: [{ count: 5, effectiveFrom: '2026-12-21' }] },
        '2026-12-21',
      ),
    ).toMatchObject({ weeklyGoalCount: 5, pendingWeeklyGoal: null });
  });
});
