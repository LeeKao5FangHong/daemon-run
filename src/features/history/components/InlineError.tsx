import { Button } from '@/components/Button';
import { useErrorSfx } from '@/hooks/useErrorSfx';
import { zhTW } from '@/locales/zh-TW';

type InlineErrorProps = {
  // 用一般用語，不放錯誤碼或例外訊息（NFR-COM-08）
  message: string;
  onRetry: () => void;
};

// 頁面其他內容還在時使用的小型錯誤列
export function InlineError({ message, onRetry }: InlineErrorProps) {
  useErrorSfx(message);

  return (
    <div role="alert" className="flex flex-wrap items-center justify-center gap-3">
      <p className="text-small text-muted">{message}</p>
      <Button variant="secondary" size="pill" onClick={onRetry}>
        {zhTW.state.retry}
      </Button>
    </div>
  );
}
