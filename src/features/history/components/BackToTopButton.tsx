import { ChevronDownIcon } from '@/components/icons/ChevronDownIcon';
import { zhTW } from '@/locales/zh-TW';

type BackToTopButtonProps = {
  onClick: () => void;
};

// 往下捲後出現的「回最頂」：下拉圖示上下翻轉，下面寫文字，白底
export function BackToTopButton({ onClick }: BackToTopButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="focus-ring press-bounce flex cursor-pointer flex-col items-center rounded-3xl border-2 border-primary bg-surface px-3 py-1.5 shadow-chip enabled:hover:shadow-hover"
    >
      <ChevronDownIcon className="size-6 rotate-180" />
      <span className="text-small">{zhTW.history.backToTop}</span>
    </button>
  );
}
