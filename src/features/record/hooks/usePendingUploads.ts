import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiError } from '@/lib/apiError';

import { discardDraft, uploadDraft } from '../recordingDraft';
import { recordingStore } from '../store';
import type { RecordingMeta } from '../types';

export type PendingStatus = 'idle' | 'uploading' | 'failed' | 'done';

// App 啟動時處理手機暫存（FR-REC-23、NFR-REC-04）：已結束但沒上傳成功的逐筆重送，
// 還在紀錄中的回傳給畫面導回計時頁恢復
export function usePendingUploads() {
  const [count, setCount] = useState(0);
  const [status, setStatus] = useState<PendingStatus>('idle');
  const [resumable, setResumable] = useState<RecordingMeta | null>(null);
  const isRunning = useRef(false);

  const run = useCallback(async () => {
    if (isRunning.current) return;
    isRunning.current = true;
    try {
      const metas = await recordingStore.list();
      setResumable(metas.find((meta) => meta.status === 'recording') ?? null);
      const ended = metas.filter((meta) => meta.status === 'ended');
      let left = ended.length;
      setCount(left);
      if (left === 0) return;
      setStatus('uploading');
      for (const meta of ended) {
        try {
          await uploadDraft(meta.id);
          left -= 1;
        } catch (error) {
          // 伺服器不收未滿 10 分鐘的紀錄，重送也沒用
          if (error instanceof ApiError && error.code === 'duration_too_short') {
            await discardDraft(meta.id);
            left -= 1;
          }
        }
        setCount(left);
      }
      setStatus(left === 0 ? 'done' : 'failed');
    } finally {
      isRunning.current = false;
    }
  }, []);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- 讀 IndexedDB 是外部系統，setState 都在 await 之後
    void run();
  }, [run]);

  return { count, status, resumable, retry: run };
}
