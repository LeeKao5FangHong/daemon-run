import type { ActivityType } from '@/types/activity';

import type { GeoFix } from './geo/locationSource';

// TODO(#81): #81 合併後改用 src/types/api/activities.ts 的 EndReason（加上 max_duration）
export type GpsEndReason = 'manual' | 'idle_auto' | 'max_duration';

export type PauseRange = { from: number; to: number };

// POST /activities/gps 的請求（FR-REC-16..22）。
// TODO(#81): 依 #81 分支的 createGpsActivityRequestSchema 定義，合併後改用 CreateGpsActivityRequest
export type GpsUploadRequest = {
  id: string;
  type: ActivityType;
  startedAt: number;
  endedAt: number;
  endReason: GpsEndReason;
  pauses: PauseRange[];
  track: {
    t: number[];
    lat: number[];
    lon: number[];
    altM: (number | null)[];
    hAccM: (number | null)[];
    vAccM: (number | null)[];
    speedMps: (number | null)[];
  };
};

// 手機暫存的一筆 GPS 紀錄（不含定位點，定位點分段另存）
export type RecordingMeta = {
  id: string;
  // 開始紀錄的使用者。同一台裝置換帳號時，重送與恢復只處理自己的紀錄（NFR-COM-02）
  userId: string;
  type: ActivityType;
  startedAt: number;
  pauses: PauseRange[];
  // 暫停中為暫停開始的時間
  pausedAt: number | null;
  status: 'recording' | 'ended';
  endedAt: number | null;
  endReason: GpsEndReason | null;
};

export type StoredRecording = { meta: RecordingMeta; points: GeoFix[] };
