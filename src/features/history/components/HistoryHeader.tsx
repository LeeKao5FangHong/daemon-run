import { useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';

import { BackIcon } from '@/components/icons/BackIcon';
import { MenuIcon } from '@/components/icons/MenuIcon';
import { SearchIcon } from '@/components/icons/SearchIcon';
import { zhTW } from '@/locales/zh-TW';

import { HeaderScenery } from './HeaderScenery';

type HistoryHeaderProps = {
  // 搜尋列右側的檢視切換鈕
  viewToggle?: ReactNode;
  // 第三排右側的排序按鈕
  sortMenu?: ReactNode;
  isSelecting: boolean;
  canSelect: boolean;
  canDelete: boolean;
  onToggleSelect: () => void;
  // 選取模式下取消所有選中的紀錄
  onClear: () => void;
  onDelete: () => void;
};

const PILL_CLASS =
  'focus-ring press-bounce pointer-events-auto inline-flex h-11 items-center justify-center gap-2 rounded-full bg-surface text-body shadow-chip enabled:cursor-pointer enabled:hover:shadow-hover';

// 搜尋欄裡的按鈕：hover 時底色變淺藍
const INNER_BUTTON_CLASS =
  'flex h-8 shrink-0 items-center justify-center rounded-full px-2 hover:bg-sky/40';

// 依 Penpot「紀錄-圖鑑」的頁首，在捲動區之外，不會跟著移動。
// 搜尋欄可輸入但還不過濾紀錄；篩選尚未實作，先停用並保留設計稿外觀
export function HistoryHeader({
  viewToggle,
  sortMenu,
  isSelecting,
  canSelect,
  canDelete,
  onToggleSelect,
  onClear,
  onDelete,
}: HistoryHeaderProps) {
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  // 只有漸層部分有底色，紀錄捲動時從第三排按鈕下方通過；透明處不擋點擊。
  // 選取模式不建立自己的堆疊層，「選取」「刪除」才能浮在整頁遮罩上方
  return (
    <header
      className={`pointer-events-none relative mx-auto w-full max-w-240 shrink-0 px-6 ${isSelecting ? '' : 'z-10'}`}
    >
      {/* 漸層從頂端到第三排按鈕的垂直中心 */}
      <div
        aria-hidden="true"
        className="pointer-events-auto absolute inset-x-0 top-0 bottom-5.5 overflow-hidden bg-sky-morning lg:hidden"
      >
        <HeaderScenery />
      </div>
      <div className="relative flex flex-col">
        <div className="pointer-events-auto flex h-16 items-center gap-1">
          <button
            type="button"
            aria-label={zhTW.nav.back}
            onClick={() => void navigate('/')}
            className="focus-ring -ml-3 inline-flex size-11 cursor-pointer items-center justify-center rounded-full lg:hidden"
          >
            <BackIcon className="size-7" />
          </button>
          <h1 className="min-w-0 truncate text-title">
            <span className="lg:hidden">{zhTW.history.title}</span>
            <span aria-hidden="true" className="hidden lg:inline">
              {zhTW.history.desktopTitle}
            </span>
          </h1>
        </div>
        <div className="flex flex-col">
          <div className="pointer-events-auto flex items-center gap-2.5">
            <div className="flex h-11 min-w-0 flex-1 items-center gap-1 rounded-full border-2 border-transparent bg-surface pr-1.5 pl-4 shadow-chip focus-within:border-green-deep focus-within:bg-surface-hover">
              <input
                ref={searchRef}
                type="search"
                aria-label={zhTW.history.search}
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                className="min-w-0 flex-1 bg-transparent text-body text-input-text focus:outline-hidden"
              />
              {/* 放大鏡一組、「篩選」加圖示一組，hover 時底色變淺藍 */}
              <button
                type="button"
                aria-label={zhTW.history.search}
                onClick={() => searchRef.current?.focus()}
                className={`focus-ring ${INNER_BUTTON_CLASS}`}
              >
                <SearchIcon />
              </button>
              <button
                type="button"
                disabled
                className={`${INNER_BUTTON_CLASS} gap-1 text-body whitespace-nowrap`}
              >
                {zhTW.history.filter}
                <MenuIcon className="size-5" />
              </button>
            </div>
            {viewToggle}
          </div>
          {/* 「建立」「選取」固定寬度與間距，進出選取模式時位置不變 */}
          <div className="pointer-events-auto mt-4 flex items-center gap-4 lg:pb-3">
            {isSelecting ? (
              // 選取模式：「建立」改為「清除」，留在選取畫面
              <button
                type="button"
                disabled={!canDelete}
                onClick={onClear}
                className={`${PILL_CLASS} relative z-40 w-16 shrink-0`}
              >
                {zhTW.history.clear}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void navigate('/record/new')}
                className={`${PILL_CLASS} w-16 shrink-0`}
              >
                {zhTW.history.create}
              </button>
            )}
            <button
              type="button"
              aria-pressed={isSelecting}
              disabled={!canSelect}
              onClick={onToggleSelect}
              className={`${PILL_CLASS} w-16 shrink-0 ${isSelecting ? 'relative z-40' : ''}`}
            >
              {zhTW.history.select}
            </button>
            {isSelecting && (
              // 只用「選取」與排序之間剩下的空間
              <div className="-mx-2 flex min-w-0 flex-1">
                <button
                  type="button"
                  disabled={!canDelete}
                  onClick={onDelete}
                  className={`${PILL_CLASS} relative z-40 w-full max-w-16 enabled:bg-rose enabled:text-error disabled:bg-disabled disabled:text-disabled-text`}
                >
                  {zhTW.history.delete}
                </button>
              </div>
            )}
            {sortMenu}
          </div>
        </div>
      </div>
    </header>
  );
}
