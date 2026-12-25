import { describe, expect, it } from 'vitest';

import {
  loginSchema,
  preferencesFormSchema,
  profileFormSchema,
  registerAccountSchema,
  registerProfileSchema,
  type ProfileFormValues,
} from './schemas';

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

const VALID_ACCOUNT = {
  nickname: '阿明',
  email: 'ming@example.com',
  password: 'abcd1234',
  confirmPassword: 'abcd1234',
};

function accountErrors(values: Partial<typeof VALID_ACCOUNT>) {
  const result = registerAccountSchema.safeParse({ ...VALID_ACCOUNT, ...values });
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe('registerAccountSchema', () => {
  it('AC-AUTH-01 「abc@」信箱格式不正確', () => {
    expect(accountErrors({ email: 'abc@' })).toEqual(['信箱格式不正確']);
  });

  it.each([
    ['abc1234', 'abc1234', '至少 8 碼，需包含英文與數字'],
    ['abcdefgh', 'abcdefgh', '至少 8 碼，需包含英文與數字'],
    ['12345678', '12345678', '至少 8 碼，需包含英文與數字'],
    ['abcd1234', 'abcd1235', '兩次輸入的密碼不一致'],
  ])('AC-AUTH-02 密碼 %s／確認 %s 時顯示「%s」', (password, confirmPassword, message) => {
    expect(accountErrors({ password, confirmPassword })).toContain(message);
  });

  it('AC-AUTH-02 英數混合 8 碼且兩次相同時通過', () => {
    expect(accountErrors({})).toEqual([]);
  });

  it('其他欄位還沒填好時，也會檢查兩次密碼不一致', () => {
    expect(accountErrors({ nickname: '', password: 'abcd1234', confirmPassword: 'x' })).toEqual([
      '請輸入暱稱',
      '兩次輸入的密碼不一致',
    ]);
  });

  it('暱稱只有空白時不通過', () => {
    expect(accountErrors({ nickname: '   ' })).toEqual(['請輸入暱稱']);
  });
});

describe('loginSchema', () => {
  it('信箱與密碼都要填', () => {
    const result = loginSchema.safeParse({ email: '', password: '' });
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      '請輸入信箱',
      '請輸入密碼',
    ]);
  });
});

describe('registerProfileSchema', () => {
  it.each([
    [{ heightCm: 300 }, '請輸入 100–250 cm'],
    [{ weightKg: 500 }, '請輸入 20–200 kg'],
    [{ gender: undefined }, '請選擇性別'],
  ])('AC-AUTH-04 %o 時顯示「%s」', (values, message) => {
    const result = registerProfileSchema.safeParse({
      gender: 'female',
      heightCm: 160,
      weightKg: 50,
      ...values,
    });
    expect(result.error?.issues[0]?.message).toBe(message);
  });
});

describe('暱稱上限（#215，暫定 20 字）', () => {
  it.each([
    ['剛好 20 字', '字'.repeat(20), []],
    ['20 個 emoji 以 20 字計', '😀'.repeat(20), []],
    ['21 字', '字'.repeat(21), ['暱稱最多 20 字']],
    ['只有空白', '   ', ['請輸入暱稱']],
  ])('個人資料表單：%s', (_, nickname, expected) => {
    expect(profileErrors({ nickname })).toEqual(expected);
  });

  it('註冊第一步超過 20 字時提示「暱稱最多 20 字」', () => {
    expect(accountErrors({ nickname: '字'.repeat(21) })).toEqual(['暱稱最多 20 字']);
    expect(accountErrors({ nickname: '字'.repeat(20) })).toEqual([]);
  });
});
