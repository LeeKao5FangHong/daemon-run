import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { useAuth } from '@/features/user';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { usePendingUploads } from '../hooks/usePendingUploads';
import { PendingUploadBanner } from './PendingUploadBanner';

// 放在 App 版面上：啟動時重送未上傳的紀錄並提示筆數（FR-REC-23），
// 有紀錄中的暫存就回到計時頁恢復（NFR-REC-04）
export function RecordingRecovery() {
  const { user } = useAuth();
  const { count, status, resumable, retry } = usePendingUploads(user?.id ?? null);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    if (!resumable || pathname.startsWith('/workout/live/')) return;
    void navigate(`/workout/live/${resumable.type}`, {
      state: { gps: 'stable', resumeId: resumable.id },
    });
    // 只在啟動時導向一次
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- 換頁不重新導向
  }, [resumable]);

  useEffect(() => {
    if (status === 'done') showToast(zhTW.workout.pendingUploaded);
  }, [status]);

  return <PendingUploadBanner count={count} status={status} onRetry={() => void retry()} />;
}
