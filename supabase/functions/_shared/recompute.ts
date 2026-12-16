// recomputeDay：依開始時間重算當日後續紀錄（FR-EFF-03、FR-EFF-04；21-supabase-schema design.md
// 「編修、隱藏、取消隱藏、刪除、還原都重算當日後續紀錄」）。
// 只產生要寫入的結果，不碰資料庫；呼叫端把結果交給 save_activity_results 在同一個交易寫入。
import type { SnapshotReason } from '../../../src/types/enums.ts';
import type { ComputeContext, DayActivity, ResultWrite } from './activityStore.ts';
import {
  computeActivity,
  type ComputeActivity,
  type ParamSet,
  type Params,
  type TrackPoints,
} from './compute.ts';

export type LoadTrack = (activityId: string) => Promise<TrackPoints | null>;

export interface RecomputeDayInput {
  /** 最新的參數版本，只給還沒有快照的紀錄用 */
  paramSet: ParamSet;
  /** 版本 → 參數；已有快照的紀錄沿用快照的版本（FR-KCAL-06） */
  paramSets: Record<string, Params>;
  /** 個人資料目前的體重，只給還沒有快照的紀錄用 */
  weightKg: number;
  /** 當日變更後計入的紀錄（未隱藏、未刪除），順序不拘 */
  activities: DayActivity[];
  /** 開始時間不早於此時間的紀錄都要重算 */
  fromStartedAt: number;
  /** 觸發重算的紀錄（批次時為多筆）；它的快照原因用 initial 或 edit，其他為 recompute */
  primary?: PrimaryActivity | PrimaryActivity[];
  loadTrack: LoadTrack;
  /** 預設為 computeActivity，測試時可替換 */
  compute?: ComputeActivity;
  /** 已經有的軌跡（例如剛匯入的檔案），不再讀資料庫 */
  tracks?: Map<string, TrackPoints | null>;
}

/** 已有快照的紀錄沿用快照的參數版本；沒有快照的新紀錄才用最新版本（FR-KCAL-06、AC-KCAL-08） */
function paramSetFor(activity: DayActivity, input: RecomputeDayInput): ParamSet {
  const version = activity.paramsVersion;
  if (version === null) return input.paramSet;
  const params =
    version === input.paramSet.version ? input.paramSet.params : input.paramSets[version];
  if (!params) throw new Error(`找不到參數版本 ${version}（紀錄 ${activity.id}）`);
  return { version, params };
}

const byStart = (a: DayActivity, b: DayActivity) =>
  a.startedAt - b.startedAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export interface PrimaryActivity {
  activityId: string;
  reason: SnapshotReason;
}

export async function recomputeDay(input: RecomputeDayInput): Promise<ResultWrite[]> {
  const compute = input.compute ?? computeActivity;
  const primaries = new Map(
    (input.primary === undefined ? [] : [input.primary].flat()).map((p) => [
      p.activityId,
      p.reason,
    ]),
  );
  const ordered = input.activities.toSorted(byStart);
  const results: ResultWrite[] = [];
  let dailyEffortBefore = 0;

  for (const activity of ordered) {
    if (activity.startedAt < input.fromStartedAt) {
      // 較早的紀錄不受影響，沿用目前快照的努力值
      dailyEffortBefore += activity.effortFinal;
      continue;
    }

    const primaryReason = primaries.get(activity.id);
    const isPrimary = primaryReason !== undefined;
    const track = activity.hasTrack
      ? input.tracks?.has(activity.id)
        ? (input.tracks.get(activity.id) ?? null)
        : await input.loadTrack(activity.id)
      : null;
    const computation = compute(
      {
        activityId: activity.id,
        type: activity.type,
        source: activity.source,
        startedAt: activity.startedAt,
        endedAt: activity.endedAt,
        elapsedSec: activity.elapsedSec,
        movingSec: activity.movingSec,
        distanceM: activity.distanceM,
        ascentM: activity.ascentM,
        // 沿用快照的體重（FR-KCAL-05、AC-KCAL-06）
        weightKg: activity.weightKgUsed ?? input.weightKg,
        track,
        // 儲存的暫停時段（FR-REC-17）；重算也扣掉暫停（NFR-COM-12）
        pauses: activity.pauses,
      },
      paramSetFor(activity, input),
      { dailyEffortBefore },
    );
    dailyEffortBefore += computation.effortFinal;
    results.push({
      activityId: activity.id,
      // 觸發的紀錄在同一次寫入中更新，不另外檢查版本
      expectedVersion: isPrimary ? null : activity.version,
      reason: primaryReason ?? 'recompute',
      computation,
    });
  }

  return results;
}

export interface ActivityChange {
  activityId: string;
  /** 變更前計入的位置；原本不計入（新增、已隱藏、已刪除）時為 null */
  before: { localDate: string; startedAt: number } | null;
  /** 變更後計入的狀態；變更後不計入（隱藏、刪除）時為 null */
  after: DayActivity | null;
  /** 觸發紀錄的快照原因：新增 initial、編修 edit、取消隱藏與還原 recompute */
  reason: SnapshotReason;
  /** 觸發紀錄已經在手上的軌跡 */
  track?: TrackPoints | null;
}

export interface RecomputeAffectedDaysInput {
  change: ActivityChange;
  loadContext: (localDate: string) => Promise<ComputeContext>;
  loadTrack: LoadTrack;
  compute?: ComputeActivity;
}

export interface RecomputeResult {
  results: ResultWrite[];
  refreshDates: string[];
  contexts: Map<string, ComputeContext>;
}

/**
 * 找出受影響的日期（開始時間跨日時為兩天），以變更前的資料庫狀態加上這次變更，
 * 逐日重算。回傳要寫入的結果與要重新彙總的日期。
 */
export async function recomputeAffectedDays({
  change,
  ...rest
}: RecomputeAffectedDaysInput): Promise<RecomputeResult> {
  return recomputeBatch({ ...rest, changes: [change] });
}

export interface RecomputeBatchInput extends Omit<RecomputeAffectedDaysInput, 'change'> {
  changes: ActivityChange[];
}

/**
 * 多筆變更一起重算（批次刪除與還原，FR-EDIT-10）：受影響日期為所有變更前後日期的聯集；
 * 每一天去掉所有變更中的紀錄、加入變更後仍計入的紀錄，從當天最早的變更開始時間重算。
 */
export async function recomputeBatch(input: RecomputeBatchInput): Promise<RecomputeResult> {
  const { changes } = input;
  const changedIds = new Set(changes.map((change) => change.activityId));
  const dates = [
    ...new Set(
      changes.flatMap((change) =>
        [change.before?.localDate, change.after?.localDate].filter(
          (date): date is string => date !== undefined,
        ),
      ),
    ),
  ].toSorted();
  const tracks = new Map<string, TrackPoints | null>();
  for (const change of changes) {
    if (change.track !== undefined) tracks.set(change.activityId, change.track);
  }

  const results: ResultWrite[] = [];
  const contexts = new Map<string, ComputeContext>();
  for (const localDate of dates) {
    const context = await input.loadContext(localDate);
    contexts.set(localDate, context);
    const activities = context.activities.filter((a) => !changedIds.has(a.id));
    const starts: number[] = [];
    const primaries: PrimaryActivity[] = [];
    for (const change of changes) {
      if (change.before?.localDate === localDate) starts.push(change.before.startedAt);
      if (change.after?.localDate === localDate) {
        activities.push(change.after);
        starts.push(change.after.startedAt);
        primaries.push({ activityId: change.activityId, reason: change.reason });
      }
    }

    results.push(
      ...(await recomputeDay({
        paramSet: context.paramSet,
        paramSets: context.paramSets,
        weightKg: context.weightKg,
        activities,
        fromStartedAt: Math.min(...starts),
        primary: primaries,
        loadTrack: input.loadTrack,
        compute: input.compute,
        tracks,
      })),
    );
  }

  return { results, refreshDates: dates, contexts };
}
