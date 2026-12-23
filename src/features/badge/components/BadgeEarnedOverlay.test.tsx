import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { resetBgm, setBgm } from '@/lib/bgmPlayer';
import { setSfxEnabled } from '@/lib/soundPrefs';
import { zhTW } from '@/locales/zh-TW';
import { flushAudio, installFakeAudio, uninstallFakeAudio } from '@/test/fakeAudio';

import type { Badge } from '../types';
import { BadgeEarnedOverlay } from './BadgeEarnedOverlay';

const copy = zhTW.badge.earnedOverlay;

function badge(id: string, name: string): Badge {
  return {
    id,
    name,
    description: '',
    iconUrl: `/${id}.svg`,
    category: 'count',
    group: 'sport',
    earnedAt: Date.parse('2026-12-10T02:00:00Z'),
    progress: 1,
    target: 1,
    unit: 'times',
    activityType: null,
  };
}

function mockReducedMotion(isReduced: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: isReduced && query.includes('prefers-reduced-motion'),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  cleanup();
});

// 先播完開場的「獲得新徽章！」，回到徽章動畫
function renderStage(ui: ReactElement) {
  vi.useFakeTimers();
  const result = render(ui);
  act(() => vi.advanceTimersByTime(2000));
  return result;
}

// 推進時間，並等音效載入完
const advance = (ms: number) =>
  act(async () => {
    vi.advanceTimersByTime(ms);
    await flushAudio();
  });

describe('徽章音效', () => {
  const two = [badge('run', '第一次跑步'), badge('walk', '第一次健走')];

  afterEach(() => {
    resetBgm();
    uninstallFakeAudio();
    localStorage.clear();
  });

  it('AC-SND-11 每個徽章各播一次音效，和徽章動畫同時開始，不提早', async () => {
    const audio = installFakeAudio();
    vi.useFakeTimers();
    const { container } = render(<BadgeEarnedOverlay badges={two} onClose={() => undefined} />);

    // 開場的「獲得新徽章！」2 秒內沒有徽章音效，徽章動畫一開始才播
    await advance(1999);
    expect(audio.played('badge')).toHaveLength(0);
    expect(screen.queryByText('第一次跑步')).not.toBeInTheDocument();
    await advance(1);
    expect(audio.played('badge')).toHaveLength(1);
    expect(screen.getByText('第一次跑步')).toBeInTheDocument();
    // 音效照常播（長 2.1 秒、不跟著動畫縮短）；徽章 0.7 秒就到定點，NEW 與「新獲得」一到定點就一起出現
    expect(container.querySelector('.badge-new-pop[style*="700ms"]')).not.toBeNull();
    // 「新獲得」、名稱和 NEW 同時出現
    const captions = container.querySelectorAll('.badge-earned-caption[style*="700ms"]');
    expect(captions.length).toBeGreaterThan(0);
    expect([...captions].every((el) => el.textContent !== '')).toBe(true);

    // 第二批：停留 3 秒後換，音效跟著第二批的動畫一起開始
    await advance(2999);
    expect(audio.played('badge')).toHaveLength(1);
    expect(screen.queryByText('第一次健走')).not.toBeInTheDocument();
    await advance(1);
    expect(audio.played('badge')).toHaveLength(2);
    expect(screen.getByText('第一次健走')).toBeInTheDocument();
    // 每批只播一次
    await advance(1500);
    expect(audio.played('badge')).toHaveLength(2);
  });

  it('用點的跳到下一批時，音效跟著下一批的動畫立刻播一次', async () => {
    const audio = installFakeAudio();
    vi.useFakeTimers();
    const three = [...two, badge('ride', '第一次騎車')];
    render(<BadgeEarnedOverlay badges={three} onClose={() => undefined} />);
    await advance(2000);
    expect(audio.played('badge')).toHaveLength(1);
    // 第一枚到中間之後才能點
    await advance(700);

    fireEvent.click(screen.getByRole('button', { name: zhTW.badge.earnedOverlay.next }));
    await advance(10);
    expect(screen.getByText('第一次健走')).toBeInTheDocument();
    expect(audio.played('badge')).toHaveLength(2);
  });

  it('AC-SND-12 系統開啟「減少動態」時徽章淡入，音效照常播放', async () => {
    const audio = installFakeAudio();
    mockReducedMotion(true);
    vi.useFakeTimers();
    const { container } = render(<BadgeEarnedOverlay badges={two} onClose={() => undefined} />);

    await advance(2000);
    expect(container.querySelector('.badge-earned-fade')).not.toBeNull();
    expect(audio.played('badge')).toHaveLength(1);
    // 減少動態：NEW 與「新獲得」在徽章淡入完成（0.4 秒）時一起淡入
    expect(container.querySelector('.badge-earned-fade[style*="400ms"]')).not.toBeNull();
  });

  it('AC-SND-13 音效關閉時沒有聲音，動畫照常顯示', async () => {
    setSfxEnabled(false);
    const audio = installFakeAudio();
    vi.useFakeTimers();
    render(<BadgeEarnedOverlay badges={two} onClose={() => undefined} />);

    await advance(2000);
    expect(audio.sources).toHaveLength(0);
    expect(screen.getByText('第一次跑步')).toBeInTheDocument();
  });

  it('AC-SND-17 獲得動畫顯示時背景音樂暫停，只有徽章音效；關閉後從暫停的地方接續', async () => {
    const audio = installFakeAudio();
    vi.useFakeTimers();
    setBgm('login');
    await advance(0);
    expect(audio.isPlaying('login')).toBe(true);

    audio.now = 12;
    const overlay = render(
      <BadgeEarnedOverlay badges={two} motion="rise" onClose={() => undefined} />,
    );
    await advance(2000);
    expect(audio.isPlaying('login')).toBe(false);
    expect(audio.played('badge')).toHaveLength(1);

    overlay.unmount();
    await advance(0);
    expect(audio.isPlaying('login')).toBe(true);
    expect(audio.sources.at(-1)).toMatchObject({ url: '/sounds/01-login.m4a', offsetSec: 12 });
  });

  it('獲得新服裝也播徽章音效', async () => {
    const audio = installFakeAudio();
    vi.useFakeTimers();
    render(<BadgeEarnedOverlay badges={two} motion="rise" onClose={() => undefined} />);

    await advance(2000);
    expect(audio.played('badge')).toHaveLength(1);
  });
});

describe('獲得徽章動畫', () => {
  it('先顯示發光的「獲得新徽章！」與閃光 2 秒，才開始播徽章', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    const { container } = render(
      <BadgeEarnedOverlay badges={[badge('run', '第一次跑步')]} onClose={onClose} />,
    );

    expect(screen.getByRole('dialog', { name: copy.intro })).toBeInTheDocument();
    expect(container.querySelectorAll('.badge-sparkle').length).toBeGreaterThan(0);
    expect(screen.queryByText('第一次跑步')).not.toBeInTheDocument();
    // 開場中點畫面或按 Escape 都不會關掉
    fireEvent.click(screen.getByRole('dialog'));
    fireEvent.keyDown(document, { key: 'Escape' });
    act(() => vi.advanceTimersByTime(1999));
    expect(screen.queryByText('第一次跑步')).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByText('第一次跑步')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('FR-BADGE-05 顯示「新獲得」與名稱；徽章到中間後，右上角的關閉鈕才有作用', () => {
    const onClose = vi.fn();
    renderStage(<BadgeEarnedOverlay badges={[badge('run', '第一次跑步')]} onClose={onClose} />);

    expect(screen.getByRole('dialog', { name: `${copy.label} 第一次跑步` })).toBeInTheDocument();
    expect(screen.getByText(copy.label)).toBeInTheDocument();
    expect(screen.getByText('第一次跑步')).toBeInTheDocument();
    expect(screen.queryByTestId('badge-next-dots')).not.toBeInTheDocument();
    const close = screen.getByRole('button', { name: copy.close });
    act(() => vi.advanceTimersByTime(699));
    fireEvent.click(close);
    expect(onClose).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    fireEvent.click(close);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('FR-BADGE-05 播放時徽章帶有旋轉、放大、S 形移動的動畫', () => {
    mockReducedMotion(false);
    const { container } = renderStage(
      <BadgeEarnedOverlay badges={[badge('run', '第一次跑步')]} onClose={() => undefined} />,
    );

    expect(container.querySelector('.badge-earned-motion')).not.toBeNull();
    expect(container.querySelector('.badge-earned-fade')).toBeNull();
    // 右上的 NEW 星爆圖，定時放大縮小
    expect(container.querySelector('.badge-new-pulse')).not.toBeNull();
    // 彩帶與菱形
    expect(container.querySelectorAll('.badge-confetti').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('.badge-sparkle').length).toBeGreaterThan(0);
  });

  it('AC-BADGE-02 兩個徽章依序顯示：先第一個，停一會兒再換第二個', () => {
    renderStage(
      <BadgeEarnedOverlay
        badges={[badge('run', '第一次跑步'), badge('walk', '第一次健走')]}
        onClose={() => undefined}
      />,
    );

    expect(screen.getByText('第一次跑步')).toBeInTheDocument();
    expect(screen.queryByText('第一次健走')).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByText('第一次健走')).toBeInTheDocument();
    expect(screen.queryByText('第一次跑步')).not.toBeInTheDocument();
  });

  it('AC-BADGE-02 電腦版一次並排顯示，最多五枚，其餘下一批', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query.includes('min-width'),
        // 電腦寬度：平板與電腦的條件都成立
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    const six = [1, 2, 3, 4, 5, 6].map((n) => badge(`b${n}`, `徽章${n}`));
    const { container } = renderStage(
      <BadgeEarnedOverlay badges={six} onClose={() => undefined} />,
    );

    // 只有中間主角走 S 形，其餘四枚是丟出去的分身
    expect(container.querySelectorAll('.badge-earned-motion')).toHaveLength(1);
    expect(container.querySelectorAll('.badge-throw-clone')).toHaveLength(4);
    expect(screen.getAllByRole('listitem')[2]).toHaveTextContent('徽章1');

    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    expect(screen.getByRole('dialog')).not.toHaveTextContent('徽章6');
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByRole('listitem')).toHaveTextContent('徽章6');
  });

  it('AC-BADGE-02 平板一次最多並排三枚', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query === '(min-width: 48rem)',
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    const five = [1, 2, 3, 4, 5].map((n) => badge(`b${n}`, `徽章${n}`));
    renderStage(<BadgeEarnedOverlay badges={five} onClose={() => undefined} />);

    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });

  it('AC-BADGE-07 系統開啟減少動態時改為淡入，不播放移動與旋轉', () => {
    mockReducedMotion(true);
    const { container } = renderStage(
      <BadgeEarnedOverlay badges={[badge('run', '第一次跑步')]} onClose={() => undefined} />,
    );

    expect(container.querySelector('.badge-earned-fade')).not.toBeNull();
    expect(container.querySelector('.badge-earned-motion')).toBeNull();
    expect(container.querySelector('.badge-confetti')).toBeNull();
    expect(container.querySelector('.badge-new-pulse')).toBeNull();
    expect(container.querySelector('.badge-sparkle')).toBeNull();
  });

  it('後面還有徽章時，點畫面、X、Escape 都只跳到下一個；最後一個才關閉', () => {
    const onClose = vi.fn();
    const three = [badge('a', '第一次跑步'), badge('b', '第一次健走'), badge('c', '第一次騎車')];
    renderStage(<BadgeEarnedOverlay badges={three} onClose={onClose} />);

    // 還沒到中間：沒有反應
    fireEvent.click(screen.getByRole('dialog'));
    expect(screen.getByText('第一次跑步')).toBeInTheDocument();
    expect(screen.getByTestId('badge-next-dots')).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(700));
    fireEvent.click(screen.getByRole('listitem'));
    expect(screen.getByText('第一次健走')).toBeInTheDocument();
    // 換了一個要重新等它到中間
    fireEvent.click(screen.getByRole('button', { name: copy.next }));
    expect(screen.getByText('第一次健走')).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(700));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByText('第一次騎車')).toBeInTheDocument();
    expect(screen.queryByTestId('badge-next-dots')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(700));
    fireEvent.click(screen.getByRole('dialog'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('>> 在徽章到中間後可直接跳到最後一個，最後一個不顯示 >>', () => {
    const onClose = vi.fn();
    const three = [badge('a', '第一次跑步'), badge('b', '第一次健走'), badge('c', '第一次騎車')];
    renderStage(<BadgeEarnedOverlay badges={three} onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: copy.skipToLast }));
    expect(screen.getByText('第一次跑步')).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(700));
    fireEvent.click(screen.getByRole('button', { name: copy.skipToLast }));
    expect(screen.getByText('第一次騎車')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: copy.skipToLast })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: copy.close })).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
  });
});
