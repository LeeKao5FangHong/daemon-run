import { afterEach, describe, expect, it, vi } from 'vitest';

import { browserLocationSource } from './browserLocationSource';
import { getLocationSource, getReplayRequest } from './getLocationSource';

// 測試功能的開關（NFR-COM-14）；預設開啟，和開發環境一樣
const testTools = vi.hoisted(() => ({ isEnabled: true }));
vi.mock('@/lib/testTools', () => ({
  get isTestToolsEnabled() {
    return testTools.isEnabled;
  },
}));

afterEach(() => {
  testTools.isEnabled = true;
  sessionStorage.clear();
});

describe('選擇定位來源', () => {
  it('沒有重播參數時用瀏覽器定位', () => {
    expect(getLocationSource('')).toBe(browserLocationSource);
  });

  it('開發環境以 ?replay=&speed= 開啟 GPX 重播，換頁後仍沿用，?replay=off 取消', () => {
    expect(getReplayRequest('?replay=sample-run&speed=10')).toEqual({
      name: 'sample-run',
      speed: 10,
    });
    expect(getReplayRequest('')).toEqual({ name: 'sample-run', speed: 10 });
    expect(getLocationSource('')).not.toBe(browserLocationSource);
    expect(getReplayRequest('?replay=off')).toBeNull();
    expect(getReplayRequest('')).toBeNull();
  });

  it('NFR-COM-14 測試功能關閉時忽略 ?replay= 與先前記住的重播，用瀏覽器定位', () => {
    expect(getReplayRequest('?replay=sample-run&speed=10')).not.toBeNull();

    testTools.isEnabled = false;
    expect(getReplayRequest('')).toBeNull();
    expect(getReplayRequest('?replay=sample-run&speed=10')).toBeNull();
    expect(getLocationSource('?replay=sample-run&speed=10')).toBe(browserLocationSource);
  });

  it('找不到重播檔時用瀏覽器定位', () => {
    expect(getLocationSource('?replay=not-exist')).toBe(browserLocationSource);
  });
});
