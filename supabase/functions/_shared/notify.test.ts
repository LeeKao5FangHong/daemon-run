import { describe, expect, it } from 'vitest';

import { afterQuietHours } from './notify.ts';

const taipei = (iso: string) => Date.parse(`${iso}+08:00`);
const delay = (iso: string, start = '22:00', end = '08:00') =>
  afterQuietHours(taipei(iso), start, end, 'Asia/Taipei');

describe('afterQuietHours', () => {
  it('AC-NOTI-07 quiet hours 22:00–09:00 delay a summary at 08:00 to 09:00', () => {
    expect(delay('2026-12-07T08:00:00', '22:00', '09:00')).toBe(taipei('2026-12-07T09:00:00'));
  });

  it('AC-NOTI-07 a summary at 07:00 is delayed to 08:00', () => {
    expect(delay('2026-12-07T07:00:00')).toBe(taipei('2026-12-07T08:00:00'));
  });

  it('AC-NOTI-07 before midnight it waits until the next morning', () => {
    expect(delay('2026-12-06T23:30:00')).toBe(taipei('2026-12-07T08:00:00'));
  });

  it('AC-NOTI-07 outside quiet hours nothing changes, including the end minute', () => {
    expect(delay('2026-12-07T08:00:00')).toBe(taipei('2026-12-07T08:00:00'));
    expect(delay('2026-12-07T21:59:00')).toBe(taipei('2026-12-07T21:59:00'));
  });

  it('AC-NOTI-07 quiet hours within one day', () => {
    expect(delay('2026-12-07T13:00:00', '12:00', '14:00')).toBe(taipei('2026-12-07T14:00:00'));
  });
});
