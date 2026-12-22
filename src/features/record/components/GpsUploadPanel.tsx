import { Button } from '@/components/Button';
import { useErrorSfx } from '@/hooks/useErrorSfx';
import { zhTW } from '@/locales/zh-TW';

type GpsUploadPanelProps = {
  status: 'uploading' | 'failed';
  onRetry: () => void;
  onHome: () => void;
};

// 結束後上傳中與上傳失敗（FR-REC-16、23）。失敗時紀錄留在手機，下次開啟 App 會自動重送
export function GpsUploadPanel({ status, onRetry, onHome }: GpsUploadPanelProps) {
  const copy = zhTW.workout;
  const isFailed = status === 'failed';
  useErrorSfx(isFailed ? copy.uploadFailedTitle : undefined);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center bg-sky-morning px-6">
      <section
        aria-live="polite"
        className="flex w-full max-w-85 flex-col items-center gap-4 rounded-dialog border-2 border-primary bg-surface p-6 text-center text-primary shadow-dialog"
      >
        <h1 className="text-title">{isFailed ? copy.uploadFailedTitle : copy.uploading}</h1>
        {isFailed && (
          <p className="text-body whitespace-pre-line text-muted">{copy.uploadFailedText}</p>
        )}
        {isFailed && (
          <div className="flex flex-wrap justify-center gap-3">
            <Button size="dialog" variant="white" onClick={onHome}>
              {copy.backHome}
            </Button>
            <Button size="dialog" onClick={onRetry}>
              {zhTW.state.retry}
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
