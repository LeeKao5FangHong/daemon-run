import { CloseIcon } from '@/components/icons/CloseIcon';
import { zhTW } from '@/locales/zh-TW';

// 搜尋欄裡的標籤：和標籤清單同樣的淺綠底圓角，右邊的 X 把這個標籤移出搜尋
export function SearchTagChip({ name, onRemove }: { name: string; onRemove: () => void }) {
  return (
    <span className="inline-flex h-7 shrink-0 items-center rounded-full border-2 border-primary bg-lime pl-2.5 text-small font-bold whitespace-nowrap text-primary">
      #{name}
      <button
        type="button"
        aria-label={zhTW.history.searchOverlay.removeTag(name)}
        onClick={onRemove}
        className="focus-ring press-bounce flex h-full cursor-pointer items-center rounded-r-full pr-1.5 pl-1"
      >
        <CloseIcon className="size-3" />
      </button>
    </span>
  );
}
