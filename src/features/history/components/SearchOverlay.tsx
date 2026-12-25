import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

import { prefersStillness } from '@/lib/motion';
import { BackIcon } from '@/components/icons/BackIcon';
import { CloseIcon } from '@/components/icons/CloseIcon';
import { SearchIcon } from '@/components/icons/SearchIcon';
import { TimeIcon } from '@/components/icons/TimeIcon';
import { zhTW } from '@/locales/zh-TW';

import { useTags } from '../hooks/useTags';
import { addRecentSearch, readRecentSearches, writeRecentSearches } from '../recentSearches';
import { buildSearchDraft, parseSearchDraft } from '../searchTags';
import { SearchTagChip } from './SearchTagChip';
import { TagSections } from './TagSections';

type SearchOverlayProps = {
  // 頁首的搜尋列
  originRef: RefObject<HTMLElement | null>;
  draft: string;
  onDraftChange: (draft: string) => void;
  onSearch: (keyword: string) => void;
  // 把輸入的字全部刪光時：不用按 Enter，直接取消目前套用中的搜尋（畫面不關）
  onCleared?: () => void;
  onClose: () => void;
};

const MOVE: KeyframeAnimationOptions = {
  duration: 260,
  easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  fill: 'both',
};

const LABEL_CLASS = 'mb-1.5 text-small font-bold text-muted';
const ROW_CLASS =
  'focus-ring press-bounce flex h-11 min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-full text-left text-body';

// 點搜尋欄後蓋住整頁的搜尋畫面（Penpot「56_Search_Typing」）
export function SearchOverlay({
  originRef,
  draft,
  onDraftChange,
  onSearch,
  onCleared,
  onClose,
}: SearchOverlayProps) {
  const copy = zhTW.history.searchOverlay;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const backgroundRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const isLeaving = useRef(false);
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });
  const [recent, setRecent] = useState(readRecentSearches);
  const tags = useTags().data ?? [];

  const text = draft.trim();
  // 已完成的標籤在搜尋欄裡是一顆顆標籤，輸入框只放正在輸入的字
  const { tags: chips, rest } = parseSearchDraft(draft);
  // 標籤後面接的是一般關鍵字（#跑步 河濱）：不再當成標籤，列出「搜尋」而不是標籤清單
  const isKeywordAfterTags =
    chips.length > 0 && rest.trim() !== '' && !rest.trimStart().startsWith('#');
  // 以 # 開頭代表要找標籤：只列標籤，可以接著輸入多個（#跑步 #河濱）；
  // 列表與「建立」針對正在輸入的最後一個標籤，空白之後就是下一個
  const isTagSearch = text.startsWith('#') && !isKeywordAfterTags;
  const typing = isKeywordAfterTags
    ? rest.trim()
    : isTagSearch
      ? draft.endsWith(' ')
        ? ''
        : (text.split(/\s+/).pop() ?? '').replace(/^#/, '')
      : text;
  const word = typing.toLowerCase();
  const canCreate = isTagSearch && word !== '' && !tags.some((tag) => tag.name === typing);

  // 點標籤是加進搜尋欄，不是立刻搜尋：可以再點別的標籤，按 Enter 才一起搜尋
  function pickTag(name: string) {
    // 留下前面完整的標籤，只換掉正在輸入的那個；後面已經輸入的關鍵字保留
    const next = chips.includes(name) ? chips : [...chips, name];
    onDraftChange(buildSearchDraft(next, isKeywordAfterTags ? rest.trimStart() : ''));
    inputRef.current?.focus();
  }

  function changeDraft(value: string) {
    onDraftChange(value);
    if (value.trim() === '') onCleared?.();
  }

  const fieldRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // 標籤變多時一律捲到最後，看得到正在輸入的地方
    const field = fieldRef.current;
    if (field) field.scrollLeft = field.scrollWidth;
  }, [draft]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    dialog.showModal();
    inputRef.current?.focus();
    animate('normal');
    // 點到按鈕與搜尋列以外的地方（空白處）就離開，和按返回一樣；鍵盤使用者按 Escape
    const closeOnBlank = (event: MouseEvent) => {
      if (!(event.target as Element).closest('button, [data-search-bar]')) {
        leave(() => onCloseRef.current());
      }
    };
    dialog.addEventListener('click', closeOnBlank);
    return () => {
      dialog.removeEventListener('click', closeOnBlank);
      dialog.close();
    };
    // 只在開啟時執行一次
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 像 Instagram 的搜尋：搜尋列從原位移到上方，米白底與返回箭頭同時出現；離開時倒著播
  function animate(direction: PlaybackDirection): Animation | undefined {
    const bar = barRef.current;
    const origin = originRef.current?.getBoundingClientRect();
    // 不支援動畫或使用者要求減少動態時直接切換
    if (!bar?.animate || !origin) return undefined;
    if (prefersStillness()) return undefined;
    const target = bar.parentElement!.getBoundingClientRect();
    const options = { ...MOVE, direction };
    backgroundRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], options);
    contentRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], options);
    backRef.current?.animate(
      [
        { opacity: 0, transform: 'translateX(-1rem)' },
        { opacity: 1, transform: 'none' },
      ],
      options,
    );
    return bar.animate(
      [
        {
          left: `${origin.left - target.left}px`,
          top: `${origin.top - target.top}px`,
          width: `${origin.width}px`,
        },
        { left: '0px', top: '0px', width: `${target.width}px` },
      ],
      options,
    );
  }

  // 動畫播完才真正離開
  function leave(then: () => void) {
    if (isLeaving.current) return;
    isLeaving.current = true;
    const animation = animate('reverse');
    if (animation) void animation.finished.then(then, then);
    else then();
  }

  // 送出空白代表取消目前的搜尋
  function search(value: string) {
    const next = value.trim();
    if (next) addRecentSearch(next);
    onDraftChange(next);
    leave(() => onSearch(next));
  }

  return (
    <dialog
      ref={dialogRef}
      aria-label={zhTW.history.search}
      onCancel={(event) => {
        event.preventDefault();
        leave(onClose);
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none overflow-x-hidden overflow-y-auto bg-transparent text-primary backdrop:bg-transparent"
    >
      <div ref={backgroundRef} aria-hidden="true" className="fixed inset-0 bg-cream" />
      <div className="relative mx-auto w-full max-w-240 px-6 pt-5 pb-6">
        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            search(draft);
          }}
        >
          <button
            ref={backRef}
            type="button"
            aria-label={zhTW.nav.back}
            // 輸入完沒按 Enter 就按返回：直接用搜尋列現有的文字查詢；搜尋列是空的才單純離開
            onClick={() => (draft.trim() ? search(draft) : leave(onClose))}
            className="focus-ring press-bounce -ml-2 flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full"
          >
            <BackIcon />
          </button>
          <div className="relative h-11 min-w-0 flex-1">
            <div
              ref={barRef}
              data-search-bar
              className="absolute top-0 left-0 flex h-11 w-full items-center gap-2 rounded-full border-2 border-primary bg-surface pr-2 pl-3.5 shadow-chip"
            >
              <SearchIcon />
              {/* 標籤與輸入框排成一列，放不下時往左捲 */}
              <div
                ref={fieldRef}
                className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {chips.map((name) => (
                  <SearchTagChip
                    key={name}
                    name={name}
                    onRemove={() =>
                      changeDraft(
                        buildSearchDraft(
                          chips.filter((other) => other !== name),
                          rest,
                        ),
                      )
                    }
                  />
                ))}
                <input
                  ref={inputRef}
                  type="search"
                  enterKeyHint="search"
                  aria-label={zhTW.history.search}
                  placeholder={chips.length === 0 ? zhTW.history.searchPlaceholder : undefined}
                  value={rest}
                  onChange={(event) => changeDraft(buildSearchDraft(chips, event.target.value))}
                  onKeyDown={(event) => {
                    // 輸入框是空的再按 Backspace：移掉最後一顆標籤
                    if (event.key === 'Backspace' && rest === '' && chips.length > 0) {
                      event.preventDefault();
                      changeDraft(buildSearchDraft(chips.slice(0, -1), ''));
                    }
                  }}
                  className="min-w-16 flex-1 bg-transparent text-body text-input-text placeholder:text-muted/70 focus:outline-hidden [&::-webkit-search-cancel-button]:hidden"
                />
              </div>
              {draft && (
                <button
                  type="button"
                  aria-label={copy.clearInput}
                  onClick={() => {
                    changeDraft('');
                    inputRef.current?.focus();
                  }}
                  className="focus-ring flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary/30 text-surface"
                >
                  <CloseIcon className="size-3.5" />
                </button>
              )}
            </div>
          </div>
        </form>
        <div ref={contentRef}>
          <TagSections
            tags={tags}
            word={word}
            createName={canCreate ? typing : null}
            onPick={(tag) => pickTag(tag.name)}
            onCreated={(tag) => pickTag(tag.name)}
            sectionClass="mt-6"
          />

          {word && !isTagSearch && (
            <section className="mt-6">
              <h2 className={LABEL_CLASS}>{copy.byKeyword}</h2>
              <button
                type="button"
                onClick={() => search(chips.length > 0 ? text : text.replace(/^#/, ''))}
                className={`${ROW_CLASS} w-full`}
              >
                <SearchIcon className="size-5" />
                {copy.searchFor(chips.length > 0 ? text : text.replace(/^#/, ''))}
              </button>
            </section>
          )}

          {recent.length > 0 && (
            <section className="mt-6">
              <h2 className={LABEL_CLASS}>{copy.recent}</h2>
              <ul>
                {recent.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <button type="button" onClick={() => search(item)} className={ROW_CLASS}>
                      <TimeIcon className="size-5 shrink-0 text-muted" />
                      <span className="truncate">{item}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={copy.remove(item)}
                      onClick={() =>
                        setRecent(writeRecentSearches(recent.filter((other) => other !== item)))
                      }
                      className="focus-ring press-bounce flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted"
                    >
                      <CloseIcon className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </dialog>
  );
}
