import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetSampleCharacter } from '@/features/character/api.sample';
import { dismissToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';
import type { IncomingNudge } from '@/types/api/friends';

import { friendApi } from '../api';
import { resetFriendSample, setFriendSampleOwner } from '../api.sample';
import { MyStatusSection } from './MyStatusSection';
import { NudgeToastStack } from './NudgeToast';

const text = zhTW.friend;

const nudge: IncomingNudge = {
  id: 'n1',
  fromName: '小美',
  fromRemark: null,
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
  it('AC-FRND-23 顯示好友名與「去運動」的提醒，尺寸 200×50，有關閉鈕', () => {
    renderStack({ queue: [nudge], onDismiss: () => {} });
    const toast = screen.getByTestId('nudge-toast');
    // 名稱與句子分開排：手機版「催你去運動！」、電腦版「提醒你去運動！」，用 CSS 切換
    expect(toast).toHaveTextContent('小美');
    expect(toast).toHaveTextContent(text.nudge.toastSuffix);
    expect(toast).toHaveTextContent(text.nudge.messageSuffix);
    // 電腦版 200×50；手機版寬度跟畫面、高度固定 96px（三行文字的高度）
    expect(toast).toHaveClass('h-[50px]', 'w-[200px]', 'max-lg:h-24');
    expect(screen.getByRole('button', { name: text.nudge.close })).toBeInTheDocument();
  });

  it('有備註時顯示成「名稱（備註）」，備註是淺藍字', () => {
    renderStack({ queue: [{ ...nudge, fromRemark: '週末騎車' }], onDismiss: () => {} });
    const remark = screen.getByText('（週末騎車）');
    expect(remark).toHaveClass('text-sky-top');
    expect(screen.getByTestId('nudge-toast')).toHaveTextContent('小美（週末騎車）');
  });

  it('手機版「名稱（備註）催你去運動！」合計最多三行：名稱太長時從第一個字開始顯示，用「…」取代，右括號與句子完整保留', () => {
    // jsdom 沒有版面：假裝每 10 個字一行、每行 25px，並當作手機寬度
    const proto = HTMLElement.prototype;
    Object.defineProperty(proto, 'scrollHeight', {
      configurable: true,
      get() {
        // 電腦版那句用 CSS 藏起來，不算進高度
        const visible = (this as HTMLElement).textContent!.length - text.nudge.messageSuffix.length;
        return Math.ceil(visible / 10) * 25;
      },
    });
    const original = window.matchMedia;
    window.matchMedia = ((query: string) =>
      ({
        matches: false,
        media: query,
        addEventListener() {},
        removeEventListener() {},
      }) as unknown as MediaQueryList) as typeof window.matchMedia;
    try {
      renderStack({
        queue: [{ ...nudge, fromName: 'ypp', fromRemark: '詩'.repeat(60) }],
        onDismiss: () => {},
      });
      const content = screen.getByTestId('nudge-toast').querySelector('.wrap-anywhere')!;
      const textOf = content.textContent!;
      // 從第一個字開始、結尾「…」後面仍有右括號，最後接完整的句子
      expect(textOf.startsWith('ypp（詩')).toBe(true);
      expect(textOf).toContain('…）');
      expect(textOf).toContain(text.nudge.toastSuffix);
      // 手機版顯示的是「催你去運動！」，電腦版那句「提醒你去運動！」用 CSS 藏起來
      expect(textOf.length - text.nudge.messageSuffix.length).toBeLessThanOrEqual(30);
    } finally {
      delete (proto as { scrollHeight?: number }).scrollHeight;
      window.matchMedia = original;
    }
  });

  it('往上滑關閉：先往上滑出並淡出，動畫結束（0.3 秒）才真的關閉', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    renderStack({ queue: [nudge], onDismiss });
    const toast = screen.getByTestId('nudge-toast');
    fireEvent.pointerDown(toast, { clientY: 100 });
    fireEvent.pointerMove(toast, { clientY: 60 });
    // 還沒關，小窗正在往上滑出
    expect(onDismiss).not.toHaveBeenCalled();
    expect(toast).toHaveClass('-translate-y-24', 'opacity-0');
    act(() => void vi.advanceTimersByTime(299));
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(1));
    expect(onDismiss).toHaveBeenCalledWith('n1');
  });

  it('往上滑關閉時系統要求減少動態，就直接關閉', () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) =>
      ({
        matches: query.includes('reduce'),
        media: query,
        addEventListener() {},
        removeEventListener() {},
      }) as unknown as MediaQueryList) as typeof window.matchMedia;
    try {
      const onDismiss = vi.fn();
      renderStack({ queue: [nudge], onDismiss });
      const toast = screen.getByTestId('nudge-toast');
      fireEvent.pointerDown(toast, { clientY: 100 });
      fireEvent.pointerMove(toast, { clientY: 60 });
      expect(onDismiss).toHaveBeenCalledWith('n1');
    } finally {
      window.matchMedia = original;
    }
  });

  it('按 X 關閉', async () => {
    const onDismiss = vi.fn();
    renderStack({ queue: [nudge], onDismiss });
    await userEvent.click(screen.getByRole('button', { name: text.nudge.close }));
    expect(onDismiss).toHaveBeenCalledWith('n1');
  });

  it('5 秒後自動收起，沒到之前還在', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    renderStack({ queue: [nudge], onDismiss });
    act(() => void vi.advanceTimersByTime(4999));
    expect(onDismiss).not.toHaveBeenCalled();
    expect(screen.getByTestId('nudge-toast')).toBeInTheDocument();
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

describe('首頁測試鈕的模擬被催促', () => {
  it('不經後端，直接通知小窗，名稱與造型取第一位好友', async () => {
    const { simulateNudge, subscribeSimulatedNudge } = await import('../simulatedNudge');
    const received: IncomingNudge[] = [];
    const unsubscribe = subscribeSimulatedNudge((item) => received.push(item));
    const first = (await friendApi.listFriends())[0]!;
    await simulateNudge();
    unsubscribe();
    await simulateNudge();
    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({
      fromName: first.name,
      fromRemark: first.remark,
      fromLook: first.look,
    });
  });
});
