// 編修與狀態變更（隱藏、取消隱藏、刪除、還原）的共用流程：
// 比較變更前後是否計入當日、重算受影響日期的後續紀錄、以版本檢查在單一交易寫入並留下編修紀錄。
import type { SupabaseClient } from '@supabase/supabase-js';

import type { SnapshotReason } from '../../../src/types/enums.ts';
import {
  getComputeContext,
  saveActivityResults,
  trackLoader,
  type ActivityWrite,
  type DayActivity,
  type FieldChange,
  type StoredActivity,
} from './activityStore.ts';
import { evaluateBadges, type BadgeGrant } from './badges.ts';
import { recomputeAffectedDays } from './recompute.ts';

/** 未隱藏、未刪除的紀錄才計入當日累計與彙總 */
export const isCounted = (activity: ActivityWrite) =>
  !activity.hidden && activity.deletedAt === null;

/** 變更後計入當日的狀態；沿用紀錄當下的體重與參數版本（FR-KCAL-05、06） */
export function toDayActivity(current: StoredActivity, next: ActivityWrite): DayActivity {
  return {
    id: next.id,
    version: current.expectedVersion,
    type: next.type,
    source: next.source,
    localDate: next.localDate,
    startedAt: next.startedAt,
    endedAt: next.endedAt,
    elapsedSec: next.elapsedSec,
    movingSec: next.movingSec,
    distanceM: next.distanceM,
    ascentM: next.ascentM,
    hasTrack: next.hasTrack,
    // 暫停時段不能編修，沿用儲存的值（FR-REC-17）
    pauses: next.pauses,
    weightKgUsed: current.weightKgUsed,
    // 沿用快照的參數版本（FR-KCAL-06）
    paramsVersion: current.paramsVersion,
    effortFinal: 0,
  };
}

export interface ChangedActivity {
  activityId: string;
  version: number;
  /** 這筆的熱量；沒有重算時為原值 */
  kcal: number | null;
  badges: BadgeGrant[];
}

export async function saveActivityChange(
  admin: SupabaseClient,
  userId: string,
  current: StoredActivity,
  next: ActivityWrite,
  options: {
    /** 計算欄位（類型、時間、距離、爬升）有變動 */
    recompute: boolean;
    /** 這筆重新計入時的快照原因 */
    reason: SnapshotReason;
    changes: FieldChange[];
  },
): Promise<ChangedActivity> {
  const countedBefore = isCounted(current);
  const countedAfter = isCounted(next);
  let results: Awaited<ReturnType<typeof recomputeAffectedDays>>['results'] = [];
  let refreshDates: string[] = [];

  // 隱藏中的紀錄改了計算欄位：不影響當日，等取消隱藏時重算
  if ((options.recompute && countedAfter) || countedBefore !== countedAfter) {
    ({ results, refreshDates } = await recomputeAffectedDays({
      change: {
        activityId: current.id,
        before: countedBefore
          ? { localDate: current.localDate, startedAt: current.startedAt }
          : null,
        after: countedAfter
          ? {
              id: next.id,
              version: current.expectedVersion,
              type: next.type,
              source: next.source,
              localDate: next.localDate,
              startedAt: next.startedAt,
              endedAt: next.endedAt,
              elapsedSec: next.elapsedSec,
              movingSec: next.movingSec,
              distanceM: next.distanceM,
              ascentM: next.ascentM,
              hasTrack: next.hasTrack,
              // 暫停時段不能編修，沿用儲存的值（FR-REC-17）
              pauses: next.pauses,
              // 沿用紀錄當下的體重（FR-KCAL-05）
              weightKgUsed: current.weightKgUsed,
              // 沿用快照的參數版本（FR-KCAL-06）
              paramsVersion: current.paramsVersion,
              effortFinal: 0,
            }
          : null,
        reason: options.reason,
      },
      loadContext: (localDate) => getComputeContext(admin, userId, localDate),
      loadTrack: trackLoader(admin, userId),
    }));
  }

  const saved = await saveActivityResults(admin, {
    userId,
    activity: { ...next, expectedVersion: current.expectedVersion },
    results,
    edit:
      options.changes.length > 0 ? { activityId: current.id, changes: options.changes } : undefined,
    refreshDates,
  });

  const own = results.find((result) => result.activityId === current.id);
  return {
    activityId: current.id,
    version: saved.versions[current.id],
    kcal: own?.computation.kcal ?? null,
    badges: await evaluateBadges(admin, userId, current.id),
  };
}
