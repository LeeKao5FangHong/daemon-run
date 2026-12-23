import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

import { BackIcon } from '@/components/icons/BackIcon';
import { SearchIcon } from '@/components/icons/SearchIcon';
import { TagSections, useTags } from '@/features/history';
import { prefersStillness } from '@/lib/motion';
import { zhTW } from '@/locales/zh-TW';

import { parseTagNames } from '../tagNames';

type TagPickerSheetProps = {
  // 表單裡的標籤欄位：輸入列從這裡移到上方
  originRef: RefObject<HTMLElement | null>;
  // 選到或輸入的標籤名稱；選完會關閉
  onPick: (names: string[]) => void;
  // 標籤在這裡被刪除後，表單也要把它移掉
  onDeleted: (name: string) => void;
  onClose: () => void;
};

const MOVE: KeyframeAnimationOptions = {
  duration: 260,
  easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  fill: 'both',
};

// 手機版點標籤欄後蓋住整頁的挑選畫面（Penpot「56_Search_Typing」同款）
export function TagPickerSheet({ originRef, onPick, onDeleted, onClose }: TagPickerSheetProps) {
  const copy = zhTW.record;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const backgroundRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const isLeaving = useRef(false);
  const [draft, setDraft] = useState('');
  const tags = useTags().data ?? [];

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    dialog.showModal();
    animate('normal');
    return () => dialog.close();
    // 只在開啟時執行一次
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 和歷史頁的搜尋畫面同一套動畫：輸入列從標籤欄移到上方，米白底與返回箭頭同時出現；離開時倒著播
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

  const word = draft.trim().replace(/^#/, '').toLowerCase();
  const newNames = parseTagNames(draft);
  // 只有一個還不存在的名稱時，出現建立標籤的按鈕
  const createName =
    newNames.length === 1 && !tags.some((tag) => tag.name === newNames[0]) ? newNames[0]! : null;

  return (
    <dialog
      ref={dialogRef}
      aria-label={copy.tagPickerTitle}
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
            if (newNames.length > 0) leave(() => onPick(newNames));
          }}
        >
          <button
            ref={backRef}
            type="button"
            aria-label={copy.closeTagPicker}
            onClick={() => leave(onClose)}
            className="focus-ring press-bounce -ml-2 flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full"
          >
            <BackIcon />
          </button>
          <div className="relative h-11 min-w-0 flex-1">
            <div
              ref={barRef}
              className="absolute top-0 left-0 flex h-11 w-full items-center gap-2 rounded-full border-2 border-primary bg-surface pr-4 pl-3.5 shadow-chip"
            >
              <SearchIcon />
              <span className="flex min-w-0 flex-1 items-center">
                <span aria-hidden="true" className="text-body font-bold text-primary">
                  #
                </span>
                <input
                  type="text"
                  // oxlint-disable-next-line jsx-a11y/no-autofocus
                  autoFocus
                  enterKeyHint="done"
                  aria-label={copy.fields.tags}
                  placeholder={copy.tagPlaceholder}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  className="min-w-0 flex-1 bg-transparent pl-0.5 text-body text-input-text placeholder:text-muted/70 focus:outline-hidden"
                />
              </span>
            </div>
          </div>
        </form>
        <div ref={contentRef}>
          {tags.length === 0 && !createName && (
            <p className="mt-6 text-small text-muted">{copy.tagPickerEmpty}</p>
          )}
          <TagSections
            tags={tags}
            word={word}
            createName={createName}
            onPick={(tag) => leave(() => onPick([tag.name]))}
            onDeleted={onDeleted}
            onCreated={(tag) => leave(() => onPick([tag.name]))}
            sectionClass="mt-6"
          />
        </div>
      </div>
    </dialog>
  );
}
