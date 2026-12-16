import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CreateGpsActivityRequest } from '@/types/api/activities';

import { httpRecordingApi } from './api.http';

const ID = '11111111-1111-4111-8111-111111111111';

afterEach(() => vi.unstubAllGlobals());

describe('httpRecordingApi', () => {
  it('POST /api/v1/activities/gps 送出整段紀錄', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ activityId: ID, version: 1, kcal: 300, brokenRecords: [], badges: [] }),
          { status: 200 },
        ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const input: CreateGpsActivityRequest = {
      id: ID,
      type: 'run',
      startedAt: 1,
      endedAt: 2,
      endReason: 'manual',
      pauses: [],
      track: {
        t: [1, 2],
        lat: [25, 25],
        lon: [121, 121],
        altM: [null, null],
        hAccM: [5, 5],
        vAccM: [null, null],
        speedMps: [null, null],
      },
    };

    const result = await httpRecordingApi.uploadGpsActivity(input);

    expect(result.activityId).toBe(ID);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/v1/activities/gps');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual(input);
  });
});
