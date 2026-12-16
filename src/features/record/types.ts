import type { ActivityType } from '@/types/activity';
import type { Pause } from '@/types/api/activities';
import type { EndReason } from '@/types/enums';

import type { GeoFix } from './geo/locationSource';

// 手機暫存的一筆 GPS 紀錄（不含定位點，定位點分段另存）
export type RecordingMeta = {
  id: string;
  // 開始紀錄的使用者。同一台裝置換帳號時，重送與恢復只處理自己的紀錄（NFR-COM-02）
  userId: string;
  type: ActivityType;
  startedAt: number;
  pauses: Pause[];
  // 暫停中為暫停開始的時間
  pausedAt: number | null;
  status: 'recording' | 'ended';
  endedAt: number | null;
  endReason: EndReason | null;
};

export type StoredRecording = { meta: RecordingMeta; points: GeoFix[] };
