import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useRecordTimer } from './useRecordTimer';

const START = new Date(2026, 11, 10, 10, 0, 0).getTime();
const MINUTE = 60_000;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
});

afterEach(() => {
  vi.useRealTimers();
});

const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

function renderStarted() {
  const hook = renderHook(() => useRecordTimer());
  act(() => hook.result.current.start());
  return hook;
}

describe('useRecordTimer', () => {
  it('呼叫 start 之前不計時', () => {
    const { result } = renderHook(() => useRecordTimer());

    advance(5 * MINUTE);
    expect(result.current).toMatchObject({ elapsedSec: 0, startedAt: null });
  });

  it('開始後在紀錄中，每秒更新', () => {
    const { result } = renderStarted();

    expect(result.current).toMatchObject({ status: 'recording', elapsedSec: 0, startedAt: START });
    advance(1000);
    expect(result.current.elapsedSec).toBe(1);
  });

  it('暫停期間不計時：10:05 暫停、10:08 繼續，10:10 時是 7 分鐘', () => {
    const { result } = renderStarted();

    advance(5 * MINUTE);
    act(() => result.current.pause());
    advance(3 * MINUTE);
    expect(result.current).toMatchObject({ status: 'paused', elapsedSec: 300 });
    act(() => result.current.resume());
    advance(2 * MINUTE);
    expect(result.current).toMatchObject({ status: 'recording', elapsedSec: 420 });
  });

  it('可以暫停多次，重複按暫停不會多算', () => {
    const { result } = renderStarted();

    for (let i = 0; i < 2; i++) {
      advance(MINUTE);
      act(() => result.current.pause());
      act(() => result.current.pause());
      advance(MINUTE);
      act(() => result.current.resume());
    }
    expect(result.current.elapsedSec).toBe(120);
  });

  it('背景分頁沒有跑計時器，回來時仍照時間戳計算', () => {
    const { result } = renderStarted();

    vi.setSystemTime(START + 30 * MINUTE);
    advance(1000);
    expect(result.current.elapsedSec).toBe(1801);
  });
});
