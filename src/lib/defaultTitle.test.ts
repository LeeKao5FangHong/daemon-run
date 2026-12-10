import { describe, expect, it } from 'vitest';

import { defaultTitle } from './defaultTitle';

describe('AC-EDIT-12 預設標題的時段界線（台灣時間）', () => {
  it.each([
    ['06:59', '夜晚'],
    ['07:00', '白天'],
    ['15:29', '白天'],
    ['15:30', '黃昏'],
    ['18:59', '黃昏'],
    ['19:00', '夜晚'],
  ])('%s 是%s', (time, period) => {
    expect(defaultTitle('run', Date.parse(`2026-12-01T${time}:00+08:00`))).toBe(`${period}的跑步`);
  });
});
