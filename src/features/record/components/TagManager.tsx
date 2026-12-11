import { useState } from 'react';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { useDeleteTag, useTags, type Tag } from '@/features/history';
import { zhTW } from '@/locales/zh-TW';

// 列出自己的標籤，可刪除（FR-EDIT-12）；刪除前先確認
export function TagManager({ onDeleted }: { onDeleted: (name: string) => void }) {
  const { data: tags } = useTags();
  const remove = useDeleteTag();
  const [target, setTarget] = useState<Tag | null>(null);

  function close() {
    setTarget(null);
    remove.reset();
  }

  if (!tags?.length) return null;

  return (
    <>
      <ul aria-label={zhTW.record.myTags} className="flex flex-wrap gap-2 pl-5">
        {tags.map((tag) => (
          <li key={tag.id}>
            <button
              type="button"
              aria-label={zhTW.record.deleteTag(tag.name)}
              onClick={() => setTarget(tag)}
              className="focus-ring press-bounce inline-flex min-h-8 cursor-pointer items-center gap-2 rounded-full border-2 border-sky bg-surface px-3 text-small"
            >
              {tag.name}
              <span aria-hidden="true">×</span>
            </button>
          </li>
        ))}
      </ul>
      <Dialog
        isOpen={target !== null}
        tone="delete"
        title={zhTW.record.deleteTagTitle(target?.name ?? '')}
        description={remove.isError ? zhTW.record.deleteTagError : zhTW.record.deleteTagDescription}
        onClose={close}
      >
        <Button size="dialog" variant="white" onClick={close}>
          {zhTW.record.cancel}
        </Button>
        <Button
          size="dialog"
          variant="danger"
          disabled={remove.isPending}
          onClick={() => {
            if (!target) return;
            remove.mutate(target.id, {
              onSuccess: () => {
                onDeleted(target.name);
                close();
              },
            });
          }}
        >
          {zhTW.record.deleteTagConfirm}
        </Button>
      </Dialog>
    </>
  );
}
