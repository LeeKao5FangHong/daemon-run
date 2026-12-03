// 新增手動紀錄（FR-REC-01、FR-REC-04）。
// 請求：{ type, startedAt（epoch 毫秒）, elapsedSec, distanceM?, ascentM?, note? }
// 回應：{ activityId, version, kcal, brokenRecords, badges }
import { z } from 'zod';

import { activityTypeSchema } from '../../../src/types/enums.ts';
import { getProfile } from '../_shared/activityStore.ts';
import { saveNewActivity, type CreatedActivity } from '../_shared/createActivity.ts';
import { EndpointError } from '../_shared/errors.ts';
import { readJson, type RequestContext } from '../_shared/http.ts';
import { localDateOf } from '../_shared/time.ts';

/** FR-REC-04：未滿 10 分鐘的紀錄不能儲存（ParamSet 的 minDurationSec） */
export const MIN_DURATION_SEC = 600;

export const createManualInputSchema = z.object({
  type: activityTypeSchema,
  startedAt: z.number().int().nonnegative(),
  elapsedSec: z.number().int().positive(),
  distanceM: z.number().nonnegative().nullable().optional(),
  ascentM: z.number().nonnegative().nullable().optional(),
  note: z.string().nullable().optional(),
});

export async function createManualActivity({
  admin,
  userId,
  request,
}: RequestContext): Promise<CreatedActivity> {
  const input = createManualInputSchema.parse(await readJson(request));
  if (input.elapsedSec < MIN_DURATION_SEC) throw new EndpointError('duration_too_short');

  const profile = await getProfile(admin, userId);
  const endedAt = input.startedAt + input.elapsedSec * 1000;
  return saveNewActivity(
    admin,
    userId,
    {
      id: crypto.randomUUID(),
      expectedVersion: null,
      type: input.type,
      source: 'manual',
      startedAt: input.startedAt,
      endedAt,
      rawStartedAt: input.startedAt,
      rawEndedAt: endedAt,
      timezone: profile.timezone,
      localDate: localDateOf(input.startedAt, profile.timezone),
      elapsedSec: input.elapsedSec,
      // 手動輸入沒有暫停資訊，移動時間等於時長
      movingSec: input.elapsedSec,
      distanceM: input.distanceM ?? null,
      ascentM: input.ascentM ?? null,
      descentM: null,
      avgSpeedMps:
        input.distanceM === null || input.distanceM === undefined
          ? null
          : Math.round((input.distanceM / input.elapsedSec) * 1000) / 1000,
      maxSpeedMps: null,
      hasTrack: false,
      note: input.note ?? null,
      hidden: false,
      deletedAt: null,
      editedAt: null,
    },
    null,
  );
}
