import { zhTW } from '@/locales/zh-TW';

type MarkAllReadButtonProps = {
  disabled: boolean;
  onClick: () => void;
};

// 與運動紀錄列表頁首的膠囊按鈕同樣式
export function MarkAllReadButton({ disabled, onClick }: MarkAllReadButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="focus-ring press-bounce inline-flex h-11 items-center rounded-full bg-surface px-4 text-body shadow-chip enabled:cursor-pointer enabled:hover:shadow-hover disabled:cursor-not-allowed disabled:text-disabled-text"
    >
      {zhTW.notify.markAllRead}
    </button>
  );
}
