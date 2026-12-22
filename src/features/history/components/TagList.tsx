import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { CloseIcon } from '@/components/icons/CloseIcon';
import { zhTW } from '@/locales/zh-TW';

import { useDeleteTag } from '../hooks/useDeleteTag';
import type { Tag } from '../types';

type TagListProps = {
  tags: Tag[];
  // 點標籤本體
  onPick: (tag: Tag) => void;
  // 標籤從整個系統刪除之後（FR-EDIT-12）
  onDeleted?: (name: string) => void;
  label?: string;
  // 排在最前面（第一行）的項目，例如「新增標籤」
  leading?: ReactNode;
};

// 標籤膠囊往右排、排滿換行；每個右方有 X，確認後從所有紀錄刪除這個標籤
export function TagList({ tags, onPick, onDeleted, label, leading }: TagListProps) {
  const copy = zhTW.record;
  const remove = useDeleteTag();
  const [target, setTarget] = useState<Tag | null>(null);

  function close() {
    setTarget(null);
    remove.reset();
  }

  return (
    <>
      <ul aria-label={label} className="flex flex-wrap items-start gap-2.5">
        {leading && <li>{leading}</li>}
        {tags.map((tag) => (
          <li
            key={tag.id}
            className="inline-flex h-9 items-center rounded-full border-2 border-primary bg-lime text-small font-bold text-primary"
          >
            <button
              type="button"
              onClick={() => onPick(tag)}
              className="focus-ring press-bounce h-full cursor-pointer rounded-l-full pr-1.5 pl-4"
            >
              #{tag.name}
            </button>
            <button
              type="button"
              aria-label={copy.deleteTag(tag.name)}
              onClick={() => setTarget(tag)}
              className="focus-ring press-bounce flex h-full cursor-pointer items-center rounded-r-full pr-2.5 pl-1"
            >
              <CloseIcon className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
      {/* 搜尋畫面本身是 dialog，確認框放到 body 才不會讓點擊穿到外層 */}
      {createPortal(
        <Dialog
          isOpen={target !== null}
          tone="delete"
          title={copy.deleteTagTitle(target?.name ?? '')}
          description={remove.isError ? copy.deleteTagError : copy.deleteTagDescription}
          onClose={close}
        >
          <Button size="dialog" variant="white" onClick={close}>
            {copy.cancel}
          </Button>
          <Button
            size="dialog"
            variant="danger"
            disabled={remove.isPending}
            onClick={() => {
              if (!target) return;
              remove.mutate(target.id, {
                onSuccess: () => {
                  onDeleted?.(target.name);
                  close();
                },
              });
            }}
          >
            {copy.deleteTagConfirm}
          </Button>
        </Dialog>,
        document.body,
      )}
    </>
  );
}
