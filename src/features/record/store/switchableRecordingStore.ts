import { memoryRecordingStore } from './memoryRecordingStore';
import type { RecordingStore } from './recordingStore';

export type SwitchableRecordingStore = RecordingStore & {
  // 改用記憶體版；已經改過就回傳 false。改用後先前寫在原本暫存裡的資料讀不到，呼叫端要整筆重寫
  fallBack(): boolean;
};

// 平常用 primary（IndexedDB）；寫入失敗時（例如部分私密瀏覽、空間不足）由呼叫端改用記憶體版，照常紀錄
export function switchableRecordingStore(primary: RecordingStore): SwitchableRecordingStore {
  let active = primary;
  let hasFallenBack = false;
  return {
    save: (meta) => active.save(meta),
    appendChunk: (id, seq, points) => active.appendChunk(id, seq, points),
    load: (id) => active.load(id),
    list: () => active.list(),
    remove: (id) => active.remove(id),
    fallBack() {
      if (hasFallenBack) return false;
      hasFallenBack = true;
      active = memoryRecordingStore();
      return true;
    },
  };
}
