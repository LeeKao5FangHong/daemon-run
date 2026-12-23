import { useEffect, useRef, useState, type KeyboardEvent } from 'react';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { CloseIcon } from '@/components/icons/CloseIcon';
import { TagSections, useTags } from '@/features/history';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { zhTW } from '@/locales/zh-TW';

import { mergeTagNames, parseTagNames } from '../tagNames';
import { TagPickerSheet } from './TagPickerSheet';

type TagFieldProps = {
  id: string;
  // 已選的標籤
  value: string[];
  onChange: (names: string[]) => void;
  // 還沒按確認的輸入；儲存時一併算進去
  draft: string;
  onDraftChange: (draft: string) => void;
};

// 紀錄的標籤：已選的以「#內容 X」顯示，X 只從這筆紀錄移除；
// 手機點輸入框開全螢幕挑選畫面，電腦在輸入框下方展開標籤列表
export function TagField({ id, value, onChange, draft, onDraftChange }: TagFieldProps) {
  const copy = zhTW.record;
  const isPhone = useMediaQuery('(max-width: 767px)');
  const tags = useTags().data ?? [];
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [isListOpen, setIsListOpen] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);

  // 標籤欄「自己」所在的 dialog（編輯紀錄的面板）不算提示窗：只有它之外另開的提示窗才放行
  function isOtherDialog(element: Element) {
    const dialog = element.closest('dialog');
    return dialog !== null && dialog !== wrapperRef.current?.closest('dialog');
  }

  // 點到標籤欄與提示窗以外的地方就收起列表
  useEffect(() => {
    if (!isListOpen) return undefined;
    const close = (event: PointerEvent) => {
      const target = event.target as Element;
      if (!wrapperRef.current?.contains(target) && !isOtherDialog(target)) setIsListOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [isListOpen]);

  function add(names: string[]) {
    onChange(mergeTagNames(value, names));
  }

  function change(text: string) {
    const parts = text.split(/[\s,，、]+/);
    // 打到分隔符就把前面的確認成標籤，剩下的留在輸入框
    if (parts.length > 1) {
      add(parts.slice(0, -1).flatMap(parseTagNames));
      onDraftChange(parts.at(-1) ?? '');
    } else {
      onDraftChange(text);
    }
  }

  function commitDraft() {
    const names = parseTagNames(draft);
    if (names.length > 0) add(names);
    onDraftChange('');
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault();
      commitDraft();
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      setIsListOpen(false);
    }
  }

  const word = draft.trim().replace(/^#/, '').toLowerCase();
  const createName =
    parseTagNames(draft).length === 1 && !tags.some((tag) => tag.name === parseTagNames(draft)[0])
      ? parseTagNames(draft)[0]!
      : null;

  return (
    <div ref={wrapperRef} className="relative flex flex-col gap-2">
      {/* 已選的標籤放在輸入欄位裡，和輸入的文字排在同一個框 */}
      {/* 外框不是 label：點到已選標籤旁的空白不會把焦點轉給輸入框、又把列表打開，
          輸入框失去焦點，列表就收起；只有 # 與輸入框（下面的 label）才是點了展開 */}
      <div
        ref={fieldRef}
        className="focus-within:focus-ring flex min-h-11 w-full cursor-text flex-wrap items-center gap-1.5 rounded-3xl bg-surface px-3 py-1.5"
      >
        {value.length > 0 && (
          <ul aria-label={copy.myTags} className="contents">
            {value.map((name) => (
              <li
                key={name}
                className="inline-flex h-8 items-center rounded-full border-2 border-primary bg-lime pl-3 text-small font-bold text-primary"
              >
                #{name}
                <button
                  type="button"
                  aria-label={copy.removeTag(name)}
                  onClick={() => setRemoving(name)}
                  className="focus-ring press-bounce flex h-full cursor-pointer items-center rounded-r-full pr-2 pl-1.5"
                >
                  <CloseIcon className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {/* 預設的 #，輸入的內容就是標籤名稱；# 與輸入框中間不留間距 */}
        <label htmlFor={id} className="flex min-w-24 flex-1 cursor-text items-center">
          <span aria-hidden="true" className="pl-1 text-body font-bold text-primary">
            #
          </span>
          <input
            ref={inputRef}
            id={id}
            type="text"
            value={draft}
            placeholder={value.length > 0 ? '' : copy.tagPlaceholder}
            // 手機只當按鈕用，輸入在挑選畫面裡
            readOnly={isPhone}
            onClick={() => (isPhone ? setIsSheetOpen(true) : setIsListOpen(true))}
            onFocus={() => !isPhone && setIsListOpen(true)}
            // 輸入框沒有焦點就收起列表；焦點移到列表或提示窗裡不算離開
            onBlur={(event) => {
              const next = event.relatedTarget as Element | null;
              if (next && (listRef.current?.contains(next) || isOtherDialog(next))) return;
              setIsListOpen(false);
            }}
            onChange={(event) => change(event.target.value)}
            onKeyDown={onKeyDown}
            className="h-8 min-w-0 flex-1 bg-transparent pr-2 pl-0.5 text-body text-primary placeholder:text-placeholder focus:outline-hidden"
          />
        </label>
      </div>
      {!isPhone && isListOpen && (tags.length > 0 || createName) && (
        <div
          ref={listRef}
          role="presentation"
          // 點列表時不讓輸入框失去焦點
          onMouseDown={(event) => event.preventDefault()}
          className="absolute top-full right-0 left-0 z-10 mt-1 max-h-60 overflow-y-auto rounded-3xl border-2 border-primary bg-surface p-3 shadow-chip"
        >
          <TagSections
            tags={tags}
            word={word}
            createName={createName}
            onPick={(tag) => {
              add([tag.name]);
              onDraftChange('');
              setIsListOpen(false);
            }}
            onDeleted={(name) => onChange(value.filter((item) => item !== name))}
            onCreated={(tag) => {
              add([tag.name]);
              onDraftChange('');
              setIsListOpen(false);
            }}
            sectionClass="mt-3 first:mt-0"
          />
        </div>
      )}
      {isSheetOpen && (
        <TagPickerSheet
          originRef={fieldRef}
          onPick={(names) => {
            add(names);
            setIsSheetOpen(false);
          }}
          onDeleted={(name) => onChange(value.filter((item) => item !== name))}
          onClose={() => setIsSheetOpen(false)}
        />
      )}
      <Dialog
        isOpen={removing !== null}
        tone="delete"
        title={copy.removeTagTitle(removing ?? '')}
        description={copy.removeTagDescription}
        onClose={() => setRemoving(null)}
      >
        <Button size="dialog" variant="white" onClick={() => setRemoving(null)}>
          {copy.cancel}
        </Button>
        <Button
          size="dialog"
          variant="danger"
          onClick={() => {
            onChange(value.filter((item) => item !== removing));
            setRemoving(null);
          }}
        >
          {copy.removeTagConfirm}
        </Button>
      </Dialog>
    </div>
  );
}
