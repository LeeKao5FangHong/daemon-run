import { CloseIcon } from '@/components/icons/CloseIcon';
import { MenuIcon } from '@/components/icons/MenuIcon';
import { SearchIcon } from '@/components/icons/SearchIcon';
import { zhTW } from '@/locales/zh-TW';

type BadgeSearchInputProps = {
  value: string;
  onChange: (value: string) => void;
  isFilterActive: boolean;
  onOpenFilter: () => void;
};

const copy = zhTW.badge;

export function BadgeSearchInput({
  value,
  onChange,
  isFilterActive,
  onOpenFilter,
}: BadgeSearchInputProps) {
  return (
    <div className="pointer-events-auto flex h-11 min-w-0 flex-1 items-center gap-1 rounded-full border-2 border-transparent bg-surface pr-1.5 pl-3 shadow-chip focus-within:border-green-deep night:focus-within:border-sky focus-within:bg-surface-hover">
      <SearchIcon />
      <input
        type="search"
        aria-label={copy.search}
        placeholder={copy.searchPlaceholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-w-0 flex-1 bg-transparent text-body text-input-text placeholder:text-muted/70 focus:outline-hidden [&::-webkit-search-cancel-button]:hidden"
      />
      {value !== '' && (
        <button
          type="button"
          aria-label={copy.clearSearch}
          onClick={() => onChange('')}
          className="focus-ring flex size-8 cursor-pointer items-center justify-center rounded-full"
        >
          <CloseIcon className="size-5" />
        </button>
      )}
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={onOpenFilter}
        // 有套用篩選時維持淺藍底
        className={`focus-ring flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-full px-2 text-body whitespace-nowrap hover:bg-sky/40 ${isFilterActive ? 'bg-sky' : ''}`}
      >
        {copy.filter}
        <MenuIcon className="size-5" />
      </button>
    </div>
  );
}
