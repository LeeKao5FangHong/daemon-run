import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { userApi, type Profile } from '@/features/user/api';
import { authService } from '@/lib/auth';

import { zhTW } from '@/locales/zh-TW';

import { App } from './App';

// 首頁要讀個人資料（暱稱、目標、時區）
const HOME_PROFILE = {
  nickname: '阿明',
  timezone: 'Asia/Taipei',
  dailyGoalMinutes: null,
  weeklyGoalCount: 1,
  pendingDailyGoal: null,
  pendingWeeklyGoal: null,
  isFirstDailyGoal: true,
  isFirstWeeklyGoal: true,
} as Profile;

afterEach(() => {
  vi.restoreAllMocks();
});

it('已登入時開啟 / 顯示首頁', async () => {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
    id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
    email: 'ming@example.com',
    emailVerified: true,
    hasProfile: true,
    hasPassword: true,
    googleLinked: false,
  });
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(HOME_PROFILE);
  render(<App />);

  // 第一次渲染要載入整個首頁，跑全部測試時常超過預設的 1 秒
  expect(
    await screen.findByRole('link', { name: zhTW.home.links.overview }, { timeout: 5000 }),
  ).toBeInTheDocument();
});
