import type { GeoFix } from '../geo/locationSource';
import type { RecordingMeta, StoredRecording } from '../types';

// GPS 紀錄的手機暫存（NFR-REC-04）。正式版用 IndexedDB，測試用記憶體版
export type RecordingStore = {
  // meta 很小，整筆覆寫
  save(meta: RecordingMeta): Promise<void>;
  // 定位點每段只新增、不重寫前面的段
  appendChunk(id: string, seq: number, points: GeoFix[]): Promise<void>;
  load(id: string): Promise<StoredRecording | null>;
  list(): Promise<RecordingMeta[]>;
  remove(id: string): Promise<void>;
};
