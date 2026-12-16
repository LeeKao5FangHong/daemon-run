import { afterEach, describe, expect, it } from 'vitest';

import { applyStoredMotion, isMotionOff, prefersStillness, setMotion } from './motion';

afterEach(() => {
  setMotion(true);
  localStorage.clear();
});

describe('播放動畫的設定', () => {
  it('預設播放', () => {
    applyStoredMotion();

    expect(isMotionOff()).toBe(false);
  });

  it('關掉後記在這台裝置，下次啟動仍是關的', () => {
    setMotion(false);
    expect(prefersStillness()).toBe(true);

    document.documentElement.removeAttribute('data-motion-off');
    applyStoredMotion();

    expect(isMotionOff()).toBe(true);
  });
});
