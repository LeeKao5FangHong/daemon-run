import { describe, expect, it } from 'vitest';

import { preferencesFormSchema, profileFormSchema, type ProfileFormValues } from './schemas';

const VALID_PROFILE: ProfileFormValues = {
  nickname: '阿明',
  gender: 'male',
  heightCm: 170,
  weightKg: 60,
  timezone: 'Asia/Taipei',
};

function profileErrors(input: Partial<Record<keyof ProfileFormValues, unknown>>) {
  const result = profileFormSchema.safeParse({ ...VALID_PROFILE, ...input });
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe('profileFormSchema', () => {
  it('AC-PROF-03 體重 0 或 500 時驗證失敗並提示 20–200 kg', () => {
    expect(profileErrors({ weightKg: 0 })).toEqual(['請輸入 20–200 kg']);
    expect(profileErrors({ weightKg: 500 })).toEqual(['請輸入 20–200 kg']);
  });

  it('AC-PROF-03 身高 300 時驗證失敗並提示 100–250 cm', () => {
    expect(profileErrors({ heightCm: 300 })).toEqual(['請輸入 100–250 cm']);
  });

  it.each([
    ['weightKg', 20],
    ['weightKg', 200],
    ['heightCm', 100],
    ['heightCm', 250],
  ] as const)('%s 為邊界值 %d 時通過', (field, value) => {
    expect(profileErrors({ [field]: value })).toEqual([]);
  });

  it('體重或身高沒填（NaN）時也提示範圍', () => {
    expect(profileErrors({ weightKg: Number.NaN })).toEqual(['請輸入 20–200 kg']);
    expect(profileErrors({ heightCm: Number.NaN })).toEqual(['請輸入 100–250 cm']);
  });

  it('暱稱只有空白時驗證失敗', () => {
    expect(profileErrors({ nickname: '   ' })).toEqual(['請輸入暱稱']);
  });

  it('性別不是男、女、不透露時驗證失敗', () => {
    expect(profileErrors({ gender: 'other' })).toEqual(['請選擇性別']);
  });
});

describe('preferencesFormSchema', () => {
  const valid = { unitSystem: 'metric', defaultActivityType: 'walk', weeklyGoalCount: 3 };

  it.each([1, 7])('每週目標 %d 次通過', (count) => {
    expect(preferencesFormSchema.safeParse({ ...valid, weeklyGoalCount: count }).success).toBe(
      true,
    );
  });

  it.each([0, 8, 2.5])('每週目標 %d 次驗證失敗並提示 1–7 次', (count) => {
    const result = preferencesFormSchema.safeParse({ ...valid, weeklyGoalCount: count });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('請輸入 1–7 次');
  });
});
