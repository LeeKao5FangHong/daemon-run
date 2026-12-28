import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  NotificationVisualsContext,
  type NotificationVisuals,
} from '@/components/notificationVisuals';
import type { Notification } from '@/types/api/notifications';

import { NotificationLeadIcon } from './NotificationLeadIcon';

const make = (patch: Partial<Notification>): Notification => ({
  id: 'n1',
  type: 'personal_record',
  title: '標題',
  body: '內文',
  link: null,
  createdAt: 0,
  readAt: null,
  ...patch,
});

const iconOf = (notification: Notification, visuals?: NotificationVisuals) => {
  const { container } = render(
    <NotificationVisualsContext value={visuals}>
      <NotificationLeadIcon notification={notification} />
    </NotificationVisualsContext>,
  );
  return container.querySelector('[data-icon]')?.getAttribute('data-icon');
};

const visuals: NotificationVisuals = {
  friendAvatar: () => <i data-testid="avatar" />,
  badgeImage: (url) => <img alt="" src={url} />,
};
const look = {
  colorId: 'default',
  faceId: null,
  hatId: null,
  accessoryId: null,
  sockId: null,
  specialId: null,
};

describe('通知左側圖示', () => {
  it('破個人紀錄是獎杯、每週摘要是報紙、運動提醒是啞鈴', () => {
    expect(iconOf(make({ type: 'personal_record' }))).toBe('personal_record');
    expect(iconOf(make({ type: 'weekly_summary' }))).toBe('weekly_summary');
    expect(iconOf(make({ type: 'workout_reminder' }))).toBe('workout_reminder');
  });

  it('新裝置登入依裝置種類顯示電腦或手機，密碼變更是編輯圖示', () => {
    const base = { type: 'account_security' } as const;
    expect(iconOf(make({ ...base, icon: { kind: 'device', device: 'desktop' } }))).toBe('desktop');
    expect(iconOf(make({ ...base, icon: { kind: 'device', device: 'mobile' } }))).toBe('mobile');
    expect(iconOf(make({ ...base, icon: { kind: 'password' } }))).toBe('password');
  });

  it('舊通知沒有圖示資料時，從標題與內文判斷裝置與密碼變更', () => {
    const base = { type: 'account_security', title: '新裝置登入' } as const;
    expect(iconOf(make({ ...base, body: '你的帳號在 … 於 macOS・Chrome 登入。' }))).toBe('desktop');
    expect(iconOf(make({ ...base, body: '你的帳號在 … 於 iPhone・Safari 登入。' }))).toBe('mobile');
    expect(iconOf(make({ type: 'account_security', title: '密碼已變更' }))).toBe('password');
  });

  it('好友通知顯示好友頭像、獲得徽章顯示徽章圖', () => {
    const friend = make({ type: 'friend_nudge', icon: { kind: 'friend', look } });
    expect(iconOf(friend, visuals)).toBe('friend');
    const badge = make({ type: 'badge_earned', icon: { kind: 'badge', iconUrl: '/b.svg' } });
    expect(iconOf(badge, visuals)).toBe('badge');
    // 舊的徽章通知沒有圖示資料，也顯示徽章圖（由畫法依內文名稱找圖）
    expect(iconOf(make({ type: 'badge_earned' }), visuals)).toBe('badge');
  });

  it('沒有頭像資料或沒有提供畫法時，退回類型的預設圖示', () => {
    expect(iconOf(make({ type: 'friend_nudge' }))).toBe('friend-default');
    // 提供畫法時，沒有造型資料的好友通知也顯示頭像（預設造型）
    expect(iconOf(make({ type: 'friend_request' }), visuals)).toBe('friend-default');
    const friend = make({ type: 'friend_nudge', icon: { kind: 'friend', look } });
    expect(iconOf(friend)).toBe('friend-default');
  });
});
