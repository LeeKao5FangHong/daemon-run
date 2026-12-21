import { useErrorSfx } from '@/hooks/useErrorSfx';
import { zhTW } from '@/locales/zh-TW';

import { Button } from './Button';
import { StatusIcon } from './StatusIcon';

type ErrorStateProps = {
  // 用一般用語，不放錯誤碼或例外訊息（NFR-COM-08）
  title?: string;
  description?: string;
  onRetry: () => void;
};

export function ErrorState({
  title = zhTW.state.errorTitle,
  description = zhTW.state.errorDescription,
  onRetry,
}: ErrorStateProps) {
  useErrorSfx(title);

  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <StatusIcon tone="error" />
      <h2 className="text-title">{title}</h2>
      <p className="text-body text-muted">{description}</p>
      <Button variant="secondary" size="l" onClick={onRetry} className="mt-3">
        {zhTW.state.retry}
      </Button>
    </div>
  );
}
