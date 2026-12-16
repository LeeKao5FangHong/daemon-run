import { zhTW } from '@/locales/zh-TW';

import type { PendingStatus } from '../hooks/usePendingUploads';

type PendingUploadBannerProps = {
  count: number;
  status: PendingStatus;
  onRetry: () => void;
};

// 「有 N 筆紀錄尚未上傳」提示（FR-REC-23）：重送中顯示進度，失敗時可以再試
export function PendingUploadBanner({ count, status, onRetry }: PendingUploadBannerProps) {
  const copy = zhTW.workout;
  if (count === 0 || status === 'idle' || status === 'done') return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-20 z-40 flex justify-center px-4">
      <output className="pointer-events-auto flex min-h-13 max-w-full items-center gap-3 rounded-input border-2 border-primary bg-yellow px-5 py-2 text-body font-bold text-primary shadow-card">
        <span>{copy.pendingUploads(count)}</span>
        {status === 'uploading' ? (
          <span className="text-small font-medium">{copy.pendingRetrying}</span>
        ) : (
          <button
            type="button"
            onClick={onRetry}
            className="focus-ring h-9 cursor-pointer rounded-full border-2 border-primary bg-surface px-4 text-small font-bold"
          >
            {zhTW.state.retry}
          </button>
        )}
      </output>
    </div>
  );
}
