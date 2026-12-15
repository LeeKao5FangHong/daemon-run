import { useCallback, useEffect, useRef, useState } from 'react';

import {
  discardDraft,
  isPermanentUploadError,
  listOwnDrafts,
  uploadDraft,
} from '../recordingDraft';
import type { RecordingMeta } from '../types';

export type PendingStatus = 'idle' | 'uploading' | 'failed' | 'done';

// App 啟動與換帳號登入時處理目前使用者的手機暫存（FR-REC-23、NFR-REC-04）：
// 已結束但沒上傳成功的逐筆重送，還在紀錄中的回傳給畫面導回計時頁恢復。userId 為 null（未登入）時不處理
export function usePendingUploads(userId: string | null) {
  const [count, setCount] = useState(0);
  const [status, setStatus] = useState<PendingStatus>('idle');
  const [resumable, setResumable] = useState<RecordingMeta | null>(null);
  const isRunning = useRef(false);

  const run = useCallback(async () => {
    if (isRunning.current || userId === null) return;
    isRunning.current = true;
    try {
      const metas = await listOwnDrafts(userId);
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
          if (isPermanentUploadError(error)) {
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
  }, [userId]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- 讀 IndexedDB 是外部系統，setState 都在 await 之後
    void run();
  }, [run]);

  return { count, status, resumable, retry: run };
}
