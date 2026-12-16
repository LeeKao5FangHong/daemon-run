import { indexedDbRecordingStore } from './indexedDbRecordingStore';
import { memoryRecordingStore } from './memoryRecordingStore';
import type { RecordingStore } from './recordingStore';

export type { RecordingStore } from './recordingStore';

// 目前使用的暫存。瀏覽器不能用 IndexedDB（例如部分私密瀏覽）時退回記憶體版，照常紀錄
export const recordingStore: RecordingStore =
  typeof indexedDB === 'undefined' ? memoryRecordingStore() : indexedDbRecordingStore();
