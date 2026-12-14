// 一次性全量重算（29-kcal-effort-compute 任務 5.4）：把暫時實作留下的快照換成新公式的結果。
// 逐日重算當日全部計入的紀錄，沿用各自快照的參數版本與體重，reason 為 recompute。
// 不碰資料庫：讀寫由呼叫端傳入的 store 負責，方便單元測試。執行入口見 runRecomputeAll.ts。
import type { ComputeContext, ResultWrite } from '../functions/_shared/activityStore.ts';
import { EndpointError } from '../functions/_shared/errors.ts';
import { recomputeDay, type LoadTrack } from '../functions/_shared/recompute.ts';

export interface UserDay {
  userId: string;
  localDate: string;
}

export interface RecomputeAllStore {
  /** 有紀錄的（使用者, 當地日期），不重複 */
  listDays: () => Promise<UserDay[]>;
  loadContext: (day: UserDay) => Promise<ComputeContext>;
  loadTrack: (userId: string) => LoadTrack;
  /** 單一交易寫入一天的結果並更新該日的每日彙總 */
  save: (day: UserDay, results: ResultWrite[]) => Promise<void>;
}

export interface RecomputeAllReport {
  days: number;
  activities: number;
  /** 版本衝突（有人同時編修）或缺個人資料而跳過的日期；可以重跑 */
  skipped: (UserDay & { reason: string })[];
}

export async function recomputeAll(store: RecomputeAllStore): Promise<RecomputeAllReport> {
  const report: RecomputeAllReport = { days: 0, activities: 0, skipped: [] };
  const seen = new Set<string>();

  for (const day of await store.listDays()) {
    const key = `${day.userId}/${day.localDate}`;
    if (seen.has(key)) continue;
    seen.add(key);

    try {
      const context = await store.loadContext(day);
      if (context.activities.length === 0) continue;
      const results = await recomputeDay({
        paramSet: context.paramSet,
        paramSets: context.paramSets,
        weightKg: context.weightKg,
        activities: context.activities,
        fromStartedAt: Math.min(...context.activities.map((activity) => activity.startedAt)),
        loadTrack: store.loadTrack(day.userId),
      });
      await store.save(day, results);
      report.days += 1;
      report.activities += results.length;
    } catch (error) {
      if (error instanceof EndpointError) {
        report.skipped.push({ ...day, reason: error.code });
        continue;
      }
      throw error;
    }
  }

  return report;
}
