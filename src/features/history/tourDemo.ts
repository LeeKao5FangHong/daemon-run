// 逐步導覽用的範例紀錄：新使用者還沒有任何紀錄時，導覽拿它示範詳情、隱藏、刪除與還原。
// 只存在記憶體，不會寫到後端；導覽結束就移除（stopTourDemo）
import { activityApi } from './api';
import type {
  ActivityDetail,
  ActivityEdit,
  ActivityPage,
  ActivitySummary,
  FieldChange,
  GetActivitiesParams,
} from './types';

export const DEMO_ACTIVITY_ID = 'tour-demo';

const DURATION_SEC = 30 * 60;
const DISTANCE_M = 5000;
const HOUR_MS = 60 * 60 * 1000;
const RETENTION_DAYS = 30;
const EDIT_FIELDS = { hidden: 'hidden', deletedAt: 'deletedAt' } as const;

type DemoState = {
  startedAt: number;
  isHidden: boolean;
  deletedAt: number | null;
  version: number;
  edits: ActivityEdit[];
};

let demo: DemoState | null = null;

export function isTourDemoOn() {
  return demo !== null;
}

export function startTourDemo(now = Date.now()) {
  demo = { startedAt: now - 3 * HOUR_MS, isHidden: false, deletedAt: null, version: 1, edits: [] };
}

export function stopTourDemo() {
  demo = null;
}

const isDemoId = (id: string) => id === DEMO_ACTIVITY_ID;

function summaryOf(state: DemoState): ActivitySummary {
  return {
    id: DEMO_ACTIVITY_ID,
    type: 'run',
    title: '範例紀錄',
    startedAt: state.startedAt,
    endedAt: state.startedAt + DURATION_SEC * 1000,
    distanceM: DISTANCE_M,
    avgSpeedMps: DISTANCE_M / DURATION_SEC,
    kcal: 294,
    isHidden: state.isHidden,
    mood: null,
    movingSec: DURATION_SEC,
    // 範例紀錄的時區是台灣
    localDate: new Date(state.startedAt + 8 * 3_600_000).toISOString().slice(0, 10),
  };
}

function detailOf(state: DemoState): ActivityDetail {
  const summary = summaryOf(state);
  return {
    ...summary,
    version: state.version,
    edits: state.edits,
    tagNames: [],
    route: null,
    note: '這是導覽用的範例紀錄，導覽結束後會自動移除。',
    source: 'manual',
    movingSec: DURATION_SEC,
    ascentM: null,
    weightKg: 60,
    kcalBreakdown: [
      { minKmh: 9, maxKmh: 12, met: 9.8, durationSec: DURATION_SEC, kcal: summary.kcal },
    ],
    segments: [{ idx: 1, startAt: summary.startedAt, endAt: summary.endedAt, status: 'counted' }],
  };
}

// 每次隱藏、刪除、還原都記一筆，版本加 1，和真的紀錄一樣
function log(state: DemoState, changes: FieldChange[]) {
  const edit = {
    id: `${DEMO_ACTIVITY_ID}-${state.edits.length + 1}`,
    editedAt: Date.now(),
    changes,
  };
  state.edits = [edit, ...state.edits];
  state.version += 1;
}

// 導覽中的 API：範例紀錄走這裡，其餘照樣交給 activityApi
export const tourAwareApi = {
  async getActivities(params: GetActivitiesParams): Promise<ActivityPage> {
    const page = await activityApi.getActivities(params);
    const state = demo;
    if (!state || params.cursor !== null) return page;
    if (params.deleted) {
      if (state.deletedAt === null) return page;
      return {
        ...page,
        items: [{ ...summaryOf(state), remainingDays: RETENTION_DAYS }, ...page.items],
      };
    }
    if (state.deletedAt !== null || (state.isHidden && !params.includeHidden)) return page;
    return { ...page, items: [summaryOf(state), ...page.items] };
  },

  async getActivity(id: string): Promise<ActivityDetail> {
    if (!demo || !isDemoId(id)) return activityApi.getActivity(id);
    return detailOf(demo);
  },

  async setHidden(id: string, isHidden: boolean, version: number): Promise<void> {
    const state = demo;
    if (!state || !isDemoId(id)) return activityApi.setHidden(id, isHidden, version);
    if (state.isHidden === isHidden) return;
    log(state, [{ field: EDIT_FIELDS.hidden, before: state.isHidden, after: isHidden }]);
    state.isHidden = isHidden;
  },

  async deleteActivities(ids: string[]): Promise<void> {
    const state = demo;
    const rest = state ? ids.filter((id) => !isDemoId(id)) : ids;
    if (state && rest.length < ids.length && state.deletedAt === null) {
      const now = Date.now();
      log(state, [{ field: EDIT_FIELDS.deletedAt, before: null, after: now }]);
      state.deletedAt = now;
    }
    if (rest.length > 0) await activityApi.deleteActivities(rest);
  },

  async restoreActivities(ids: string[]): Promise<void> {
    const state = demo;
    const rest = state ? ids.filter((id) => !isDemoId(id)) : ids;
    if (state && rest.length < ids.length && state.deletedAt !== null) {
      log(state, [{ field: EDIT_FIELDS.deletedAt, before: state.deletedAt, after: null }]);
      state.deletedAt = null;
    }
    if (rest.length > 0) await activityApi.restoreActivities(rest);
  },
};
