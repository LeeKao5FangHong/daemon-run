// 隱藏、取消隱藏、刪除、還原（FR-EDIT-07、FR-EDIT-08、FR-EFF-04）。
// 請求：{ activityId, version, action: 'hide' | 'unhide' | 'delete' | 'restore' }
// 回應：{ activityId, version, kcal, badges }
// 四種操作都會重算當日後續紀錄並更新每日彙總（design.md「編修、隱藏、取消隱藏、刪除、還原都重算當日後續紀錄」）。
import { z } from 'zod';

import { getActivity, type ActivityWrite } from '../_shared/activityStore.ts';
import { saveActivityChange, type ChangedActivity } from '../_shared/changeActivity.ts';
import { EndpointError } from '../_shared/errors.ts';
import { readJson, type RequestContext } from '../_shared/http.ts';

/** FR-EDIT-08：刪除後 30 天內可還原 */
export const RESTORE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

export const setStateInputSchema = z.object({
  activityId: z.uuid(),
  version: z.number().int().positive(),
  action: z.enum(['hide', 'unhide', 'delete', 'restore']),
});

export async function setActivityState({
  admin,
  userId,
  request,
}: RequestContext): Promise<ChangedActivity> {
  const { activityId, version, action } = setStateInputSchema.parse(await readJson(request));
  const current = await getActivity(admin, userId, activityId);
  const now = Date.now();

  if (action === 'restore') {
    // 不在最近刪除，或刪除已滿 30 天
    if (current.deletedAt === null || now - current.deletedAt >= RESTORE_WINDOW_MS) {
      throw new EndpointError('not_found');
    }
  } else if (current.deletedAt !== null) {
    throw new EndpointError('not_found');
  }
  if (current.expectedVersion !== version) throw new EndpointError('conflict');

  const next: ActivityWrite = { ...current };
  if (action === 'hide' || action === 'unhide') next.hidden = action === 'hide';
  if (action === 'delete') next.deletedAt = now;
  if (action === 'restore') next.deletedAt = null;

  const field = action === 'hide' || action === 'unhide' ? 'hidden' : 'deletedAt';
  if (next[field] === current[field]) {
    return { activityId, version: current.expectedVersion, kcal: null, badges: [] };
  }

  return saveActivityChange(admin, userId, current, next, {
    recompute: false,
    // 重新計入當日時產生新快照
    reason: 'recompute',
    changes: [{ field, before: current[field], after: next[field] }],
  });
}
