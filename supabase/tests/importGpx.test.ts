// 匯入 GPX 端點（spec api-endpoints「Activity write endpoints validate input and reject invalid records」）
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { callEndpoint, countActivities, importGpxActivity } from './helpers/endpoint.ts';
import { gpxForm, insertProfile, sampleGpx } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
let user: TestUser;

beforeAll(async () => {
  user = await createTestUser();
  await insertProfile(user.id);
});

afterAll(async () => {
  await user?.cleanup();
});

describe('activities-import-gpx', () => {
  it('AC-REC-03 a 45-minute GPX keeps its start time and duration', async () => {
    const response = await callEndpoint<{ activityId: string }>(
      importGpxActivity,
      user,
      gpxForm(sampleGpx('2026-11-20T22:00:00Z', 45), { type: 'run' }),
    );

    expect(response.status).toBe(200);
    const { data } = await admin
      .from('activities')
      .select('type, source, started_at, elapsed_sec, local_date, has_track')
      .eq('id', response.body.activityId)
      .single();
    expect(data).toEqual({
      type: 'run',
      source: 'gpx',
      started_at: '2026-11-20T22:00:00+00:00',
      elapsed_sec: 2700,
      local_date: '2026-11-21',
      has_track: true,
    });
    const { data: track } = await admin
      .from('activity_tracks')
      .select('points')
      .eq('activity_id', response.body.activityId)
      .single();
    expect(track?.points.t).toHaveLength(271);
  });

  it('AC-REC-04 invalid uploads are rejected without creating a record', async () => {
    const gpx = sampleGpx('2026-11-25T22:00:00Z', 20);
    const uploads: [string, FormData, number, string][] = [
      [
        'photo.jpg',
        gpxForm(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]), {
          fileName: 'photo.jpg',
        }),
        422,
        'invalid_file_type',
      ],
      ['truncated', gpxForm(gpx.slice(0, gpx.length / 2)), 422, 'invalid_gpx'],
      ['25 MB', gpxForm(gpx + ' '.repeat(25 * 1024 * 1024)), 413, 'file_too_large'],
      [
        'external entity',
        gpxForm(
          gpx.replace('<gpx', '<!DOCTYPE gpx [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>\n<gpx'),
        ),
        422,
        'invalid_gpx',
      ],
    ];
    const before = await countActivities(user.id);

    for (const [, form, status, code] of uploads) {
      const response = await callEndpoint(importGpxActivity, user, form);
      expect(response).toEqual({ status, body: { error: { code } } });
    }

    expect(await countActivities(user.id)).toBe(before);
  });

  it('AC-REC-06 re-importing the same file warns about a possible duplicate', async () => {
    const gpx = sampleGpx('2026-11-27T22:00:00Z', 30);
    const first = await callEndpoint(importGpxActivity, user, gpxForm(gpx));
    expect(first.status).toBe(200);
    const before = await countActivities(user.id);

    const again = await callEndpoint(importGpxActivity, user, gpxForm(gpx));
    expect(again).toEqual({ status: 409, body: { error: { code: 'possible_duplicate' } } });
    expect(await countActivities(user.id)).toBe(before);

    const confirmed = await callEndpoint(
      importGpxActivity,
      user,
      gpxForm(gpx, { confirmDuplicate: true }),
    );
    expect(confirmed.status).toBe(200);
    expect(await countActivities(user.id)).toBe(before + 1);
  });

  it('rejects a GPX shorter than 10 minutes', async () => {
    const response = await callEndpoint(
      importGpxActivity,
      user,
      gpxForm(sampleGpx('2026-11-29T22:00:00Z', 8)),
    );

    expect(response).toEqual({ status: 422, body: { error: { code: 'duration_too_short' } } });
  });

  describe('title, mood and tags', () => {
    async function ownTag(name: string): Promise<string> {
      const { data, error } = await admin
        .from('tags')
        .insert({ user_id: user.id, name })
        .select('id')
        .single();
      if (error) throw error;
      return data.id;
    }

    it('stores the title, mood and tags sent with the file', async () => {
      const tagId = await ownTag('匯入');
      const form = gpxForm(sampleGpx('2026-10-01T01:00:00Z', 30));
      form.append('title', '  晨間慢跑  ');
      form.append('mood', 'happy');
      form.append('tagIds', tagId);

      const response = await callEndpoint<{ activityId: string }>(importGpxActivity, user, form);

      expect(response.status).toBe(200);
      const { data } = await admin
        .from('activities')
        .select('title, mood, activity_tags(tag_id)')
        .eq('id', response.body.activityId)
        .single();
      expect(data).toEqual({
        title: '晨間慢跑',
        mood: 'happy',
        activity_tags: [{ tag_id: tagId }],
      });
    });

    it('stores the default title when no title is sent', async () => {
      // 2026-10-02T10:00Z 是台北 18:00
      const response = await callEndpoint<{ activityId: string }>(
        importGpxActivity,
        user,
        gpxForm(sampleGpx('2026-10-02T10:00:00Z', 30), { type: 'run' }),
      );

      expect(response.status).toBe(200);
      const { data } = await admin
        .from('activities')
        .select('title, mood')
        .eq('id', response.body.activityId)
        .single();
      expect(data).toEqual({ title: '黃昏的跑步', mood: null });
    });

    it("another user's tag is rejected without creating a record", async () => {
      const other = await createTestUser();
      try {
        const { data } = await admin
          .from('tags')
          .insert({ user_id: other.id, name: '別人的' })
          .select('id')
          .single();
        const form = gpxForm(sampleGpx('2026-10-03T01:00:00Z', 30));
        form.append('tagIds', data!.id);
        const before = await countActivities(user.id);

        const response = await callEndpoint(importGpxActivity, user, form);

        expect(response).toEqual({ status: 400, body: { error: { code: 'invalid_request' } } });
        expect(await countActivities(user.id)).toBe(before);
      } finally {
        await other.cleanup();
      }
    });

    it('a title over 120 characters is rejected', async () => {
      const form = gpxForm(sampleGpx('2026-10-04T01:00:00Z', 30));
      form.append('title', '跑'.repeat(121));

      const response = await callEndpoint(importGpxActivity, user, form);

      expect(response).toEqual({ status: 400, body: { error: { code: 'invalid_request' } } });
    });
  });
});
