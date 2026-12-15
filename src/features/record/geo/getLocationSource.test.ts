import { afterEach, describe, expect, it } from 'vitest';

import { browserLocationSource } from './browserLocationSource';
import { getLocationSource, getReplayRequest } from './getLocationSource';

afterEach(() => sessionStorage.clear());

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

  it('找不到重播檔時用瀏覽器定位', () => {
    expect(getLocationSource('?replay=not-exist')).toBe(browserLocationSource);
  });
});
