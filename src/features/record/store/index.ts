import { isNativeApp } from '@/lib/platform';

import { filesystemRecordingStore } from './filesystemRecordingStore';
import { indexedDbRecordingStore } from './indexedDbRecordingStore';
import { memoryRecordingStore } from './memoryRecordingStore';
import { switchableRecordingStore } from './switchableRecordingStore';

export type { RecordingStore } from './recordingStore';

function primaryStore() {
  // App 存在手機的檔案（#238）；網頁用 IndexedDB，瀏覽器沒有時直接用記憶體版
  if (isNativeApp()) return filesystemRecordingStore();
  return typeof indexedDB === 'undefined' ? memoryRecordingStore() : indexedDbRecordingStore();
}

// 目前使用的暫存。寫不進去時，createDraft 與 useRecordingDraft 會呼叫 fallBack() 改用記憶體版，
// 照常紀錄（重新整理會遺失）
export const recordingStore = switchableRecordingStore(primaryStore());
