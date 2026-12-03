// 編修紀錄（FR-EDIT-01～06、NFR-EDIT-02）。
// 請求：{ activityId, version, changes: { type?, startedAt?, elapsedSec?, distanceM?, ascentM?, note? } }
//   version 是讀到的紀錄版本；與資料庫不同時回傳 conflict
// 回應：{ activityId, version, kcal, badges }
import { z } from 'zod';

import { activityTypeSchema } from '../../../src/types/enums.ts';
import { getActivity, type ActivityWrite, type FieldChange } from '../_shared/activityStore.ts';
import { saveActivityChange, type ChangedActivity } from '../_shared/changeActivity.ts';
import { EndpointError } from '../_shared/errors.ts';
import { readJson, type RequestContext } from '../_shared/http.ts';
import { localDateOf } from '../_shared/time.ts';
import { MIN_DURATION_SEC } from '../activities-create-manual/handler.ts';

export const updateInputSchema = z.object({
  activityId: z.uuid(),
  version: z.number().int().positive(),
  changes: z
    .object({
      type: activityTypeSchema,
      startedAt: z.number().int().nonnegative(),
      elapsedSec: z.number().int().positive(),
      distanceM: z.number().nonnegative().nullable(),
      ascentM: z.number().nonnegative().nullable(),
      note: z.string().nullable(),
    })
    .partial()
    .strict(),
});

/** FR-EDIT-02：GPS／匯入紀錄由軌跡計算的欄位 */
const TRACK_FIELDS = ['startedAt', 'elapsedSec', 'distanceM', 'ascentM'] as const;
/** 會重算熱量與努力值的欄位（record-edit.md「可編輯的欄位」） */
const RECOMPUTE_FIELDS = ['type', 'startedAt', 'elapsedSec', 'distanceM', 'ascentM'] as const;

export async function updateActivity({
  admin,
  userId,
  request,
}: RequestContext): Promise<ChangedActivity> {
  const { activityId, version, changes } = updateInputSchema.parse(await readJson(request));
  const current = await getActivity(admin, userId, activityId);
  if (current.deletedAt !== null) throw new EndpointError('not_found');
  if (current.source !== 'manual' && TRACK_FIELDS.some((field) => field in changes)) {
    throw new EndpointError('field_read_only');
  }
  if (current.expectedVersion !== version) throw new EndpointError('conflict');

  const startedAt = changes.startedAt ?? current.startedAt;
  const elapsedSec = changes.elapsedSec ?? current.elapsedSec;
  if (elapsedSec < MIN_DURATION_SEC) throw new EndpointError('duration_too_short');

  const next: ActivityWrite = {
    ...current,
    type: changes.type ?? current.type,
    note: changes.note === undefined ? current.note : changes.note,
  };
  if (current.source === 'manual') {
    next.startedAt = startedAt;
    next.endedAt = startedAt + elapsedSec * 1000;
    next.elapsedSec = elapsedSec;
    next.movingSec = elapsedSec;
    next.localDate = localDateOf(startedAt, current.timezone);
    next.distanceM = changes.distanceM === undefined ? current.distanceM : changes.distanceM;
    next.ascentM = changes.ascentM === undefined ? current.ascentM : changes.ascentM;
    next.avgSpeedMps =
      next.distanceM === null ? null : Math.round((next.distanceM / elapsedSec) * 1000) / 1000;
  }

  const fieldChanges: FieldChange[] = Object.keys(changes)
    .map((key) => key as keyof typeof changes)
    .filter((field) => next[field] !== current[field])
    .map((field) => ({ field, before: current[field], after: next[field] }));
  if (fieldChanges.length === 0) {
    return { activityId, version: current.expectedVersion, kcal: null, badges: [] };
  }
  next.editedAt = Date.now();

  return saveActivityChange(admin, userId, current, next, {
    recompute: fieldChanges.some(({ field }) =>
      (RECOMPUTE_FIELDS as readonly string[]).includes(field),
    ),
    reason: 'edit',
    changes: fieldChanges,
  });
}
