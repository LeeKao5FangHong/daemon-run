// 新增紀錄的共用流程（手動輸入、GPX 匯入與 GPS）：計算、重算當日後續紀錄、單一交易寫入、徽章判斷、破紀錄判斷、
// 荷包蛋獎勵（FR-COIN-01..05；只在新增時發放，編修不發放）。
import type { SupabaseClient } from '@supabase/supabase-js';

import {
  getComputeContext,
  saveActivityResults,
  trackLoader,
  type ActivityWrite,
} from './activityStore.ts';
import type { CoinReward } from '../../../src/types/api/character.ts';
import { evaluateBadges, type BadgeGrant } from './badges.ts';
import { grantActivityCoins } from './coins.ts';
import type { TrackPoints } from './compute.ts';
import { notifyBrokenRecords } from './personalRecordNotification.ts';
import {
  findBrokenRecords,
  getPersonalRecordsFor,
  isStreakRecordBroken,
  previousValuesOf,
  type BrokenRecord,
} from './personalRecords.ts';
import { recomputeAffectedDays } from './recompute.ts';

export interface CreatedActivity {
  activityId: string;
  version: number;
  kcal: number;
  /** 這筆打破的個人紀錄（FR-TRD-05） */
  brokenRecords: BrokenRecord[];
  /** 打破的那幾項在這筆之前的舊數值 */
  previousRecords: Partial<Record<BrokenRecord, number>>;
  badges: BadgeGrant[];
  coins: CoinReward;
}

export async function saveNewActivity(
  admin: SupabaseClient,
  userId: string,
  activity: ActivityWrite,
  track: TrackPoints | null,
): Promise<CreatedActivity> {
  const recordsBefore = await getPersonalRecordsFor(admin, userId);

  const { results, refreshDates } = await recomputeAffectedDays({
    change: {
      activityId: activity.id,
      before: null,
      after: {
        id: activity.id,
        version: 0,
        type: activity.type,
        source: activity.source,
        localDate: activity.localDate,
        startedAt: activity.startedAt,
        endedAt: activity.endedAt,
        elapsedSec: activity.elapsedSec,
        movingSec: activity.movingSec,
        distanceM: activity.distanceM,
        ascentM: activity.ascentM,
        hasTrack: activity.hasTrack,
        pauses: activity.pauses,
        // 還沒有快照：用個人資料目前的體重（FR-KCAL-05）
        weightKgUsed: null,
        paramsVersion: null,
        effortFinal: 0,
      },
      reason: 'initial',
      track,
    },
    loadContext: (localDate) => getComputeContext(admin, userId, localDate),
    loadTrack: trackLoader(admin, userId),
  });

  const saved = await saveActivityResults(admin, {
    userId,
    activity,
    track: track ? { activityId: activity.id, points: track } : undefined,
    results,
    refreshDates,
  });

  const own = results.find((result) => result.activityId === activity.id)!;
  const brokenRecords = findBrokenRecords(recordsBefore, activity);
  if (isStreakRecordBroken(recordsBefore, await getPersonalRecordsFor(admin, userId))) {
    brokenRecords.push('longestStreak');
  }
  await notifyBrokenRecords(admin, userId, activity.id, brokenRecords);
  return {
    activityId: activity.id,
    version: saved.versions[activity.id],
    kcal: own.computation.kcal,
    brokenRecords,
    previousRecords: previousValuesOf(recordsBefore, brokenRecords),
    badges: await evaluateBadges(admin, userId, activity.id),
    coins: await grantActivityCoins(admin, userId, activity.id),
  };
}
