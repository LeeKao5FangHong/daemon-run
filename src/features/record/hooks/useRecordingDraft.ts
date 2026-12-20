import { useCallback, useEffect, useRef } from 'react';

import type { GeoFix } from '../geo/locationSource';
import { recordingStore } from '../store';
import type { RecordingMeta } from '../types';

// 每隔這麼久把新的定位點存成一段（NFR-REC-04：遺失不超過最後 30 秒）
export const SAVE_INTERVAL_MS = 30_000;

type UseRecordingDraftOptions = {
  meta: RecordingMeta | null;
  points: GeoFix[];
  // 從暫存恢復時已經存過的點數
  savedCount?: number;
};

// 紀錄中資料的手機暫存（useRecordingDraft）：每 30 秒、切到背景與呼叫 flush 時，
// 把還沒存的定位點新增一段（不重寫前面的段），並覆寫 meta
export function useRecordingDraft({ meta, points, savedCount = 0 }: UseRecordingDraftOptions) {
  const latest = useRef({ meta, points });
  useEffect(() => {
    latest.current = { meta, points };
  });
  const saved = useRef(savedCount);
  // 依序寫入，避免兩次 flush 同時新增同一段
  const queue = useRef<Promise<void>>(Promise.resolve());

  const flush = useCallback((override?: RecordingMeta) => {
    const run = async () => {
      const current = override ?? latest.current.meta;
      if (!current) return;
      const write = async () => {
        const fresh = latest.current.points.slice(saved.current);
        if (fresh.length > 0) {
          // 段號用目前已存的點數，恢復後接著存也不會重複
          await recordingStore.appendChunk(current.id, saved.current, fresh);
          saved.current += fresh.length;
        }
        await recordingStore.save(current);
      };
      try {
        await write();
      } catch (error) {
        // 暫存寫不進去：改用記憶體版，前面存過的段讀不到，所以從第一個點整筆重寫
        if (!recordingStore.fallBack()) throw error;
        saved.current = 0;
        await write();
      }
    };
    queue.current = queue.current.then(run, run);
    return queue.current;
  }, []);

  // 前面插入定位點時（開發用的「＋10 分鐘」鈕），分段暫存只能往後加，要整筆重寫
  const rewrite = useCallback((current: RecordingMeta, all: GeoFix[]) => {
    const run = async () => {
      await recordingStore.remove(current.id);
      await recordingStore.save(current);
      await recordingStore.appendChunk(current.id, 0, all);
      saved.current = all.length;
    };
    queue.current = queue.current.then(run, run);
    return queue.current;
  }, []);

  const isRecording = meta?.status === 'recording';
  useEffect(() => {
    if (!isRecording) return undefined;
    const timer = setInterval(() => void flush(), SAVE_INTERVAL_MS);
    const handleHidden = () => {
      if (document.visibilityState === 'hidden') void flush();
    };
    const handlePageHide = () => void flush();
    document.addEventListener('visibilitychange', handleHidden);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', handleHidden);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [isRecording, flush]);

  return { flush, rewrite };
}
