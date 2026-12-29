import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AppLayout } from '@/app/AppLayout';
import { Providers } from '@/app/providers';
import { zhTW } from '@/locales/zh-TW';
import type { NotificationPrefs } from '@/types/api/account';
import type { Notification } from '@/types/api/notifications';

import { notifyApi } from './api';
import { NotificationCenterPage, NotificationSettingsPage } from './index';

const text = zhTW.notify;
let items: Notification[];
let prefs: NotificationPrefs;

const record = (id: string): Notification => ({
  id,
  type: 'personal_record',
  title: `新的個人紀錄 ${id}`,
  body: '最遠距離 8.2 km',
  link: '/activities/1',
  createdAt: Date.now(),
  readAt: null,
});

const unread = () => items.filter((item) => item.readAt === null).length;

beforeEach(() => {
  vi.restoreAllMocks();
  items = [];
  prefs = {
    // 與 API 一樣，沒存過的類型回傳預設值（DEFAULT_TYPE_PREFS；每週摘要信預設關閉）
    typePrefs: {
      personal_record: { enabled: true, channels: ['in_app'] },
      badge_earned: { enabled: true, channels: ['in_app'] },
      weekly_summary: { enabled: true, channels: ['in_app'] },
      account_security: { enabled: true, channels: ['in_app', 'email'] },
    },
    quietStart: '22:00',
    quietEnd: '08:00',
    workoutReminders: [],
  };
  vi.spyOn(notifyApi, 'getNotifications').mockImplementation(async () => ({
    items: [...items],
    nextCursor: null,
    unreadCount: unread(),
  }));
  vi.spyOn(notifyApi, 'markRead').mockImplementation(async (id) => {
    items = items.map((item) => (item.id === id ? { ...item, readAt: 1 } : item));
  });
  vi.spyOn(notifyApi, 'markAllRead').mockImplementation(async () => {
    items = items.map((item) => ({ ...item, readAt: 1 }));
  });
  vi.spyOn(notifyApi, 'getPrefs').mockImplementation(async () => prefs);
  vi.spyOn(notifyApi, 'savePrefs').mockImplementation(async (next) => (prefs = next));
});

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      {
        element: <AppLayout />,
        children: [
          { path: '/notifications', element: <NotificationCenterPage /> },
          { path: '/notifications/settings', element: <NotificationSettingsPage /> },
          { path: '/activities/:id', element: <p>紀錄詳情</p> },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );
}

// 桌機導覽列與手機頁首各有一個鈴鐺，jsdom 不套用版面所以兩個都在
const bell = async (count: number) =>
  (await screen.findAllByRole('link', { name: zhTW.nav.unread(count) }))[0];

describe('通知中心', () => {
  it('AC-NOTI-01 一則未讀通知出現在清單，鈴鐺顯示 1', async () => {
    items = [record('a')];
    renderAt('/notifications');

    expect(await screen.findByText('新的個人紀錄 a')).toBeInTheDocument();
    expect(screen.getByText(text.unreadCount(1))).toBeInTheDocument();
    // 通知頁本身不放鈴鐺
    expect(screen.queryByRole('link', { name: zhTW.nav.unread(1) })).not.toBeInTheDocument();
  });

  it('AC-NOTI-01 其他頁面的鈴鐺顯示未讀數', async () => {
    items = [record('a')];
    renderAt('/activities/1');

    expect(await bell(1)).toBeInTheDocument();
  });

  it('好友提醒的名稱粗體，和「提醒你去運動！」之間有空格（舊通知也補上）', async () => {
    items = [
      { ...record('a'), type: 'friend_nudge', title: '好友提醒', body: '小愛提醒你去運動！' },
      { ...record('b'), type: 'friend_nudge', title: '好友提醒', body: '小明 提醒你去運動！' },
    ];
    renderAt('/notifications');

    const first = (await screen.findByText('小愛')).parentElement;
    expect(first?.textContent).toBe('小愛 提醒你去運動！');
    expect(screen.getByText('小愛').tagName).toBe('B');
    expect(screen.getByText('小明').parentElement?.textContent).toBe('小明 提醒你去運動！');
  });

  it('好友申請的名稱也是粗體', async () => {
    items = [
      { ...record('c'), type: 'friend_request', title: '好友申請', body: '阿明 想加你為好友' },
    ];
    renderAt('/notifications');

    const name = await screen.findByText('阿明');
    expect(name.tagName).toBe('B');
    expect(name.parentElement?.textContent).toBe('阿明 想加你為好友');
  });

  it('AC-NOTI-02 點擊通知標為已讀並開啟紀錄詳情', async () => {
    items = [record('a')];
    renderAt('/notifications');

    await userEvent.click(await screen.findByRole('button', { name: /新的個人紀錄 a/ }));

    expect(await screen.findByText('紀錄詳情')).toBeInTheDocument();
    expect(notifyApi.markRead).toHaveBeenCalledWith('a');
  });

  it('AC-NOTI-03 全部標為已讀後未讀歸零', async () => {
    items = [record('a'), record('b'), record('c')];
    renderAt('/notifications');
    expect(await screen.findByText(text.unreadCount(3))).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: text.markAllRead }));

    expect(await screen.findByText(text.allReadDone)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText(text.noUnread)).toBeInTheDocument());
  });

  it('沒有通知時顯示空狀態', async () => {
    renderAt('/notifications');

    expect(await screen.findByText(text.emptyTitle)).toBeInTheDocument();
  });

  it('載入失敗可以重試', async () => {
    vi.mocked(notifyApi.getNotifications).mockRejectedValue(new Error('x'));
    renderAt('/notifications');

    expect(
      await screen.findByText(text.errorTitle, undefined, { timeout: 15_000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: zhTW.state.retry })).toBeInTheDocument();
  }, 20_000);
});

const group = async (name: string) => within(await screen.findByRole('group', { name }));

describe('通知設定', () => {
  it('AC-NOTI-05 帳號安全固定開啟，無法操作', async () => {
    renderAt('/notifications/settings');

    const toggle = (await group(text.types.account_security.title)).getByRole('switch');

    expect(toggle).toBeChecked();
    expect(toggle).toBeDisabled();
  });

  it('AC-NOTI-13 沒存過設定時，每週摘要只勾 App 內、信箱不勾', async () => {
    renderAt('/notifications/settings');
    const weekly = await group(text.types.weekly_summary.title);

    expect(weekly.getByRole('switch')).toBeChecked();
    expect(weekly.getByRole('checkbox', { name: text.channels.in_app })).toBeChecked();
    expect(weekly.getByRole('checkbox', { name: text.channels.email })).not.toBeChecked();
  });

  it('AC-NOTI-18 購買鹹酥雞通知固定開啟，無法操作', async () => {
    renderAt('/notifications/settings');

    const row = await group(text.types.gem_purchase.title);
    const toggle = row.getByRole('switch');

    expect(toggle).toBeChecked();
    expect(toggle).toBeDisabled();
    expect(row.getByText(text.gemPurchaseNote)).toBeInTheDocument();
  });

  it('AC-NOTI-04 關閉每週摘要的信箱，只保留 App 內', async () => {
    prefs.typePrefs.weekly_summary = { enabled: true, channels: ['in_app', 'email'] };
    renderAt('/notifications/settings');
    const weekly = await group(text.types.weekly_summary.title);

    await userEvent.click(weekly.getByRole('checkbox', { name: text.channels.email }));

    await waitFor(() =>
      expect(prefs.typePrefs.weekly_summary).toEqual({ enabled: true, channels: ['in_app'] }),
    );
    expect(weekly.getByRole('checkbox', { name: text.channels.email })).not.toBeChecked();

    await userEvent.click(weekly.getByRole('switch'));

    await waitFor(() =>
      expect(prefs.typePrefs.weekly_summary).toEqual({ enabled: false, channels: [] }),
    );
  });

  it('運動提醒預設關閉；開啟後只有一個提醒時間，點星期就加入或取消', async () => {
    renderAt('/notifications/settings');
    const reminder = await group(text.types.workout_reminder.title);
    expect(reminder.getByRole('switch')).not.toBeChecked();
    expect(
      screen.queryByRole('region', { name: text.workoutReminder.title }),
    ).not.toBeInTheDocument();

    await userEvent.click(reminder.getByRole('switch'));
    await waitFor(() =>
      expect(prefs.typePrefs.workout_reminder).toEqual({ enabled: true, channels: ['in_app'] }),
    );
    const editor = within(await screen.findByRole('region', { name: text.workoutReminder.title }));

    // 預設 19:00；沒選星期顯示「隔日」，點星期就以這個時間加入
    expect(editor.getByRole('button', { name: /提醒時間/ })).toHaveTextContent('19:00');
    expect(editor.getByText('隔日')).toBeInTheDocument();
    await userEvent.click(editor.getByRole('button', { name: '三' }));
    await userEvent.click(editor.getByRole('button', { name: '六' }));
    await waitFor(() =>
      expect(prefs.workoutReminders).toEqual([
        { weekday: 3, time: '19:00' },
        { weekday: 6, time: '19:00' },
      ]),
    );

    expect(editor.getByText('週三、六')).toBeInTheDocument();

    // 點「提醒時間」從面板選：上午 07:30，所有星期一起換
    await userEvent.click(editor.getByRole('button', { name: /提醒時間/ }));
    const sheet = within(
      await screen.findByRole('dialog', { name: text.workoutReminder.sheetTitle }),
    );
    await userEvent.click(sheet.getByRole('button', { name: '上午' }));
    await userEvent.click(sheet.getByRole('button', { name: '07' }));
    await userEvent.click(sheet.getByRole('button', { name: '30' }));
    await userEvent.click(sheet.getByRole('button', { name: text.confirm }));
    await waitFor(() =>
      expect(prefs.workoutReminders).toEqual([
        { weekday: 3, time: '07:30' },
        { weekday: 6, time: '07:30' },
      ]),
    );

    await userEvent.click(editor.getByRole('button', { name: '三' }));
    await waitFor(() => expect(prefs.workoutReminders).toEqual([{ weekday: 6, time: '07:30' }]));

    // 一到五＝平日、六日＝假日、一到日＝每日
    const summary = () => editor.getByRole('group', { name: text.workoutReminder.pickWeekdays });
    await userEvent.click(editor.getByRole('button', { name: '日' }));
    await waitFor(() => expect(summary()).toHaveTextContent('假日'));
    for (const name of ['一', '二', '三', '四', '五']) {
      await userEvent.click(editor.getByRole('button', { name }));
    }
    await waitFor(() => expect(summary()).toHaveTextContent('每日'));
    for (const name of ['六', '日']) await userEvent.click(editor.getByRole('button', { name }));
    await waitFor(() => expect(summary()).toHaveTextContent('平日'));
  });

  it('儲存失敗時提示並還原', async () => {
    vi.mocked(notifyApi.savePrefs).mockRejectedValue(new Error('x'));
    renderAt('/notifications/settings');
    const toggle = (await group(text.types.badge_earned.title)).getByRole('switch');

    await userEvent.click(toggle);

    expect(await screen.findByText(text.saveFailed)).toBeInTheDocument();
    expect(toggle).toBeChecked();
  });

  it('在勿擾時段面板改開始時間，按確定才送出', async () => {
    renderAt('/notifications/settings');
    const card = await screen.findByRole('button', { name: /22:00 – 08:00/ });
    const pickStart = async () => {
      await userEvent.click(card);
      const start = within(screen.getByRole('group', { name: text.quietStart }));
      await userEvent.click(start.getByRole('radio', { name: '23:00' }));
    };

    await pickStart();
    await userEvent.click(screen.getByRole('button', { name: text.cancel }));
    expect(notifyApi.savePrefs).not.toHaveBeenCalled();

    await pickStart();
    await userEvent.click(screen.getByRole('button', { name: text.confirm }));
    await waitFor(() => expect(prefs).toMatchObject({ quietStart: '23:00', quietEnd: '08:00' }));
  });
});
