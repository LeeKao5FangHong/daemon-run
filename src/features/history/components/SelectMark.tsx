import { CheckIcon } from '@/components/icons/CheckIcon';

// 選取模式下取代「詳細」的圓圈：未選是空心，選中是實心打勾。
// 只是外觀，選取狀態由卡片上的按鈕（aria-pressed）表達
export function SelectMark({ isSelected }: { isSelected: boolean }) {
  return (
    // 上方留 8 px
    <span aria-hidden="true" className="inline-flex shrink-0 pt-2">
      <span
        data-testid="select-mark"
        data-selected={isSelected}
        className={`inline-flex size-7 items-center justify-center rounded-full border-2 border-primary ${isSelected ? 'bg-primary text-surface' : 'bg-surface'}`}
      >
        {isSelected && <CheckIcon className="size-4" />}
      </span>
    </span>
  );
}
