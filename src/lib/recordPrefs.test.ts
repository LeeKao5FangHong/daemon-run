import { afterEach, expect, it, vi } from 'vitest';

import { isMoreOptionsAutoOpen, setMoreOptionsAutoOpen } from './recordPrefs';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

it('第一次使用的裝置：自動展開更多選項是開的', () => {
  expect(isMoreOptionsAutoOpen()).toBe(true);
});

it('關閉後記在這台裝置，再開啟就回到開', () => {
  setMoreOptionsAutoOpen(false);
  expect(isMoreOptionsAutoOpen()).toBe(false);
  setMoreOptionsAutoOpen(true);
  expect(isMoreOptionsAutoOpen()).toBe(true);
});

it('瀏覽器不讓寫入時維持開啟', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  expect(() => setMoreOptionsAutoOpen(false)).not.toThrow();
  expect(isMoreOptionsAutoOpen()).toBe(true);
});
