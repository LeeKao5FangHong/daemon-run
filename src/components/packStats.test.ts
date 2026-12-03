import { describe, expect, it } from 'vitest';

import { packStats } from './packStats';

describe('packStats', () => {
  it('放得下時三項在同一張卡', () => {
    expect(packStats([100, 130, 50], 300)).toEqual([3]);
  });

  it('寬度剛好相等時仍放得下', () => {
    expect(packStats([100, 200], 300)).toEqual([2]);
  });

  it('塞不下的項目換到下一張卡', () => {
    expect(packStats([150, 150, 100], 300)).toEqual([2, 1]);
  });

  it('一張卡最多三項', () => {
    expect(packStats([10, 10, 10, 10, 10], 300)).toEqual([3, 2]);
  });

  it('單一項目比卡片寬時仍獨自一張卡', () => {
    expect(packStats([400, 50], 300)).toEqual([1, 1]);
  });
});
