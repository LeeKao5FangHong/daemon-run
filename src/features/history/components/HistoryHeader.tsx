import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';

import { HeaderScenery } from '@/components/HeaderScenery';
import { MenuIcon } from '@/components/icons/MenuIcon';
import { SearchIcon } from '@/components/icons/SearchIcon';
import { PageTitleRow } from '@/components/PageTitleRow';
import { zhTW } from '@/locales/zh-TW';

import { useSearchDraft } from '../hooks/useSearchDraft';
import { buildSearchDraft, parseSearchDraft } from '../searchTags';
import { SearchTagChip } from './SearchTagChip';
import { SearchOverlay } from './SearchOverlay';

// 中文字約兩個數字寬；用來估文字框要多寬才不會把字切掉
function textWidthCh(text: string) {
  let width = 0;
  for (const char of text) width += char.charCodeAt(0) > 255 ? 2 : 1;
  return width;
}

type HistoryHeaderProps = {
  // 目前套用的關鍵字
  keyword: string;
  onSearch: (keyword: string) => void;
  isFilterActive: boolean;
  onOpenFilter: () => void;
  // 搜尋列右側的檢視切換鈕
  viewToggle?: ReactNode;
  // 第三排接在「選取」後面的「最近刪除」
  recentlyDeletedLink?: ReactNode;
  // 第三排右側的排序按鈕
  sortMenu?: ReactNode;
  isSelecting: boolean;
  canSelect: boolean;
  canDelete: boolean;
  // 選中的紀錄數，顯示在「刪除」「還原」按鈕後面
  selectedCount?: number;
  onToggleSelect: () => void;
  // 選取模式下取消所有選中的紀錄
  onClear: () => void;
  onDelete: () => void;
  // 最近刪除：沒有「建立」，選取後的動作是「還原」，返回回到運動紀錄
  isDeletedView?: boolean;
};

const PILL_CLASS =
  'focus-ring press-bounce pointer-events-auto inline-flex h-11 items-center justify-center gap-2 rounded-full bg-surface text-body shadow-chip enabled:cursor-pointer enabled:hover:shadow-hover disabled:bg-disabled disabled:text-disabled-text';

// 搜尋欄裡的按鈕：hover 時底色變淺藍
const INNER_BUTTON_CLASS =
  'flex h-8 shrink-0 items-center justify-center rounded-full px-2 hover:bg-sky/40';

// 依 Penpot「紀錄-圖鑑」的頁首，在捲動區之外，不會跟著移動。
export function HistoryHeader({
  keyword,
  onSearch,
  isFilterActive,
  onOpenFilter,
  viewToggle,
  recentlyDeletedLink,
  sortMenu,
  isSelecting,
  canSelect,
  canDelete,
  selectedCount = 0,
  onToggleSelect,
  onClear,
  onDelete,
  isDeletedView = false,
}: HistoryHeaderProps) {
  const navigate = useNavigate();
  const [isSearching, setIsSearching] = useState(false);
  const [draft, setDraft] = useSearchDraft(keyword);
  const openSearch = () => {
    // 開啟已送出的標籤搜尋：最後一個標籤後面補空白，搜尋欄裡也是標籤，而不是輸入到一半的字
    if (draft.trim().startsWith('#') && draft.trim() === keyword.trim() && !/\s$/.test(draft)) {
      setDraft(`${draft} `);
    }
    setIsSearching(true);
  };
  // 搜尋畫面的進出動畫以這個搜尋列為起點與終點
  const searchBarRef = useRef<HTMLDivElement>(null);
  // 標籤搜尋：標籤在搜尋欄裡是一顆顆標籤，X 把它移出搜尋並立刻重新搜尋；
  // 已送出的搜尋最後一個字也算標籤，輸入到一半的字留在文字框裡
  const { tags: searchTags, rest: searchRest } = parseSearchDraft(
    draft,
    draft.trim() === keyword.trim(),
  );
  const fieldRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // 內容變長時捲到最後，看得到最新輸入的地方
    const field = fieldRef.current;
    if (field) field.scrollLeft = field.scrollWidth;
  }, [draft, isSearching]);
  const removeSearchTag = (name: string) => {
    const next = buildSearchDraft(
      searchTags.filter((tag) => tag !== name),
      searchRest,
    ).trim();
    setDraft(next);
    if (next !== keyword) onSearch(next);
  };

  // 只有漸層部分有底色，紀錄捲動時從第三排按鈕下方通過；透明處不擋點擊
  return (
    <header className="pointer-events-none relative z-10 w-full shrink-0">
      {/* 漸層從頂端到第三排按鈕的垂直中心 */}
      <div
        aria-hidden="true"
        className="pointer-events-auto absolute top-0 right-[calc(-1*var(--scrollbar,0px))] bottom-5.5 left-0 overflow-hidden bg-sky-morning lg:[--peak-height:92px]"
      >
        <HeaderScenery />
      </div>
      <div className="relative mx-auto flex w-full max-w-240 flex-col px-6">
        <PageTitleRow
          // 手機版右側讓出通知與選單按鈕，高度與它們所在的頁首相同
          className="pointer-events-auto max-lg:h-18 max-lg:pr-26"
          hideBackOnDesktop
          onBack={() => void navigate(isDeletedView ? '/history' : '/')}
          title={
            isDeletedView ? (
              zhTW.history.recentlyDeleted
            ) : (
              <>
                <span className="lg:hidden">{zhTW.history.title}</span>
                <span aria-hidden="true" className="hidden lg:inline">
                  {zhTW.history.desktopTitle}
                </span>
              </>
            )
          }
        />
        <div className="flex flex-col max-lg:mt-2">
          <div className="pointer-events-auto flex items-center gap-2.5">
            {/* 搜尋畫面開著時由那邊的搜尋列接手，這裡先隱形 */}
            <div
              ref={searchBarRef}
              className={`flex h-11 min-w-0 flex-1 items-center gap-1 rounded-full border-2 border-transparent bg-surface pr-1.5 pl-2 shadow-chip focus-within:border-green-deep night:focus-within:border-sky focus-within:bg-surface-hover ${isSearching ? 'opacity-0' : ''}`}
            >
              {/* 放大鏡與搜尋欄都開啟搜尋畫面；這裡顯示輸入中的文字，送出後才過濾 */}
              <button
                type="button"
                aria-label={zhTW.history.search}
                onClick={openSearch}
                className={`focus-ring cursor-pointer ${INNER_BUTTON_CLASS}`}
              >
                <SearchIcon />
              </button>
              {/* 標籤與文字排成一列，放不下時可以左右滑動 */}
              <div
                ref={fieldRef}
                className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {searchTags.map((name) => (
                  <SearchTagChip key={name} name={name} onRemove={() => removeSearchTag(name)} />
                ))}
                <input
                  type="search"
                  readOnly
                  aria-label={zhTW.history.search}
                  aria-haspopup="dialog"
                  placeholder={searchTags.length === 0 ? zhTW.history.searchPlaceholder : undefined}
                  value={searchRest}
                  onClick={openSearch}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter') return;
                    event.preventDefault();
                    openSearch();
                  }}
                  // 文字框寬度跟著文字長，超過的部分由外層捲動，而不是被切掉
                  style={{ minWidth: `${textWidthCh(searchRest) + 1}ch` }}
                  className="min-w-8 flex-1 shrink-0 cursor-pointer bg-transparent text-body text-input-text placeholder:text-muted/70 focus:outline-hidden [&::-webkit-search-cancel-button]:hidden"
                />
              </div>
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={onOpenFilter}
                // 有套用篩選時維持淺藍底
                className={`focus-ring cursor-pointer ${INNER_BUTTON_CLASS} gap-1 text-body whitespace-nowrap ${isFilterActive ? 'bg-sky' : ''}`}
              >
                {zhTW.history.filter}
                <MenuIcon className="size-5" />
              </button>
            </div>
            {viewToggle}
          </div>
          {/* 「建立」「選取」固定寬度與間距，進出選取模式時位置不變 */}
          <div className="pointer-events-auto mt-4 flex items-center gap-4">
            {isDeletedView ? null : isSelecting ? (
              // 選取模式：「建立」改為「清除」，留在選取畫面
              <button
                type="button"
                disabled={!canDelete}
                onClick={onClear}
                className={`${PILL_CLASS} w-16 shrink-0`}
              >
                {zhTW.history.clear}
              </button>
            ) : (
              <button
                type="button"
                data-tour="create"
                onClick={() => void navigate('/record/new')}
                className={`${PILL_CLASS} w-16 shrink-0`}
              >
                {zhTW.history.create}
              </button>
            )}
            <button
              type="button"
              data-tour="select"
              disabled={!canSelect}
              onClick={onToggleSelect}
              // 選取模式下改為淺藍底的「取消」，按了離開選取模式
              className={`${PILL_CLASS} w-16 shrink-0 ${isSelecting ? 'enabled:bg-sky night:enabled:text-ink' : ''}`}
            >
              {isSelecting ? zhTW.history.cancel : zhTW.history.select}
            </button>
            {isSelecting && isDeletedView && (
              // 最近刪除沒有「建立」，「清除」放在「取消」旁邊，「選取」的位置不動
              <button
                type="button"
                disabled={!canDelete}
                onClick={onClear}
                className={`${PILL_CLASS} w-16 shrink-0`}
              >
                {zhTW.history.clear}
              </button>
            )}
            {isSelecting && (
              // 按鈕寬度隨文字改變，往右長；最多用到「選取」與排序之間剩下的空間
              <div className="flex min-w-0 flex-1">
                <button
                  type="button"
                  data-tour="delete"
                  disabled={!canDelete}
                  onClick={onDelete}
                  className={`${PILL_CLASS} min-w-16 shrink-0 px-4 ${isDeletedView ? 'enabled:bg-green enabled:text-green-deep' : 'enabled:bg-rose enabled:text-[#8f1d1d]'} disabled:bg-disabled disabled:text-disabled-text`}
                >
                  {isDeletedView ? zhTW.history.restore : zhTW.history.delete}
                  {selectedCount > 0 && ` (${selectedCount > 99 ? '99+' : selectedCount})`}
                </button>
              </div>
            )}
            {recentlyDeletedLink}
            {/* 手機版選取中把排序讓出來，「刪除／還原」加上數量後才有空間往右長 */}
            <div className={isSelecting ? 'max-lg:hidden lg:contents' : 'contents'}>{sortMenu}</div>
          </div>
        </div>
      </div>
      {isSearching && (
        <div className="pointer-events-auto">
          <SearchOverlay
            originRef={searchBarRef}
            draft={draft}
            onDraftChange={setDraft}
            onCleared={() => {
              if (keyword !== '') onSearch('');
            }}
            onClose={() => setIsSearching(false)}
            onSearch={(next) => {
              setIsSearching(false);
              if (next !== keyword) onSearch(next);
            }}
          />
        </div>
      )}
    </header>
  );
}
