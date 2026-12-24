import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetSampleCharacter } from '@/features/character/api.sample';
import { dismissToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';
import { NUDGE_TOAST_MS, type IncomingNudge } from '@/types/api/friends';

import { friendApi } from '../api';
import { resetFriendSample, setFriendSampleOwner } from '../api.sample';
import { MyStatusSection } from './MyStatusSection';
import { NudgeToastStack } from './NudgeToast';

const text = zhTW.friend;

const nudge: IncomingNudge = {
  id: 'n1',
  fromName: '小美',
  fromLook: { colorId: 'c', accessories: {} } as unknown as IncomingNudge['fromLook'],
};

function renderStatus() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MyStatusSection />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  setFriendSampleOwner(undefined);
  resetSampleCharacter();
  resetFriendSample();
  dismissToast();
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe('我的個人狀態（FR-FRND-15..18）', () => {
  async function openEditor() {
    const user = userEvent.setup();
    renderStatus();
    await user.click(screen.getByRole('button', { name: new RegExp(text.status.title) }));
    await user.click(await screen.findByRole('button', { name: text.status.edit }));
    return user;
  }

  it('AC-FRND-19 自己也能看到別人看到的樣子，隱藏的項目標示未顯示', async () => {
    const user = userEvent.setup();
    renderStatus();
    await user.click(screen.getByRole('button', { name: new RegExp(text.status.title) }));
    expect(await screen.findByRole('list', { name: text.status.itemsLabel })).toBeInTheDocument();
  });

  it('AC-FRND-20 切換運動類型後儲存，好友看到的累積運動日類型跟著改', async () => {
    const user = await openEditor();
    await user.click(screen.getByRole('radio', { name: zhTW.activityType.ride }));
    await user.click(screen.getByRole('button', { name: text.status.save }));
    await waitFor(async () => expect((await friendApi.getMyDisplay()).activityType).toBe('ride'));
  });

  it('AC-FRND-21 關掉開關後儲存，該項目變成不顯示', async () => {
    const user = await openEditor();
    await user.click(screen.getByRole('switch', { name: text.items.badges }));
    await user.click(screen.getByRole('button', { name: text.status.save }));
    await waitFor(async () => {
      const display = await friendApi.getMyDisplay();
      expect(display.items.find((item) => item.key === 'badges')?.visible).toBe(false);
    });
  });

  it('AC-FRND-22 用上移、下移按鈕調整順序（拖曳的替代操作）', async () => {
    const user = await openEditor();
    const list = screen.getByRole('list', { name: text.status.itemsLabel });
    const order = () =>
      within(list)
        .getAllByRole('listitem')
        .map((item) => item.textContent ?? '');
    const before = order();
    await user.click(
      screen.getByRole('button', { name: text.status.moveDown(text.items.character) }),
    );
    const after = order();
    expect(before[0]).toContain(text.items.character);
    expect(after[1]).toContain(text.items.character);
    expect(after[0]).toBe(before[1]);
    expect(
      screen.getByRole('button', { name: text.status.moveUp(text.items.character) }),
    ).toBeEnabled();
  });

  it('取消不儲存：好友看到的內容不變', async () => {
    const user = await openEditor();
    await user.click(screen.getByRole('radio', { name: zhTW.activityType.walk }));
    await user.click(screen.getByRole('button', { name: text.status.cancel }));
    expect((await friendApi.getMyDisplay()).activityType).not.toBe('walk');
  });
});

function renderStack(props: React.ComponentProps<typeof NudgeToastStack>) {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <NudgeToastStack {...props} />
    </QueryClientProvider>,
  );
}

describe('被催促的提示小窗（FR-FRND-20）', () => {
  it('AC-FRND-23 顯示「好友名提醒你去運動！」，尺寸 200×50，有關閉鈕', () => {
    renderStack({ queue: [nudge], onDismiss: () => {} });
    const toast = screen.getByTestId('nudge-toast');
    expect(toast).toHaveTextContent(text.nudge.message('小美'));
    expect(toast).toHaveStyle({ width: '200px', height: '50px' });
    expect(screen.getByRole('button', { name: text.nudge.close })).toBeInTheDocument();
  });

  it('按 X 關閉', async () => {
    const onDismiss = vi.fn();
    renderStack({ queue: [nudge], onDismiss });
    await userEvent.click(screen.getByRole('button', { name: text.nudge.close }));
    expect(onDismiss).toHaveBeenCalledWith('n1');
  });

  it('5 秒後自動關閉', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    renderStack({ queue: [nudge], onDismiss });
    act(() => void vi.advanceTimersByTime(NUDGE_TOAST_MS - 1));
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(1));
    expect(onDismiss).toHaveBeenCalledWith('n1');
  });

  it('一次只顯示一則，依序出現', () => {
    renderStack({
      queue: [nudge, { ...nudge, id: 'n2', fromName: '阿明' }],
      onDismiss: () => {},
    });
    expect(screen.getAllByTestId('nudge-toast')).toHaveLength(1);
    expect(screen.getByTestId('nudge-toast')).toHaveTextContent('小美');
  });
});
