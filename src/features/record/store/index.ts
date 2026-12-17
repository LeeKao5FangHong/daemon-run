import { indexedDbRecordingStore } from './indexedDbRecordingStore';
import { memoryRecordingStore } from './memoryRecordingStore';
import { switchableRecordingStore } from './switchableRecordingStore';

export type { RecordingStore } from './recordingStore';

// 目前使用的暫存。瀏覽器沒有 IndexedDB 時直接用記憶體版；有但寫不進去時，
// createDraft 與 useRecordingDraft 會呼叫 fallBack() 改用記憶體版，照常紀錄（重新整理會遺失）
export const recordingStore = switchableRecordingStore(
  typeof indexedDB === 'undefined' ? memoryRecordingStore() : indexedDbRecordingStore(),
);
