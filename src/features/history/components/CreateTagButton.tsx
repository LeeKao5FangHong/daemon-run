import { zhTW } from '@/locales/zh-TW';

import { useCreateTag } from '../hooks/useCreateTag';
import type { Tag } from '../types';

type CreateTagButtonProps = {
  name: string;
  onCreated: (tag: Tag) => void;
};

// 輸入的標籤還不存在時出現，按下才真正建立標籤
export function CreateTagButton({ name, onCreated }: CreateTagButtonProps) {
  const create = useCreateTag();

  return (
    <div>
      {/* 虛線的標籤，「新增標籤」按鈕在標籤裡面 */}
      <div className="inline-flex h-9 items-center gap-2 rounded-full border-2 border-dashed border-primary bg-surface pr-1 pl-4 text-small font-bold text-primary">
        #{name}
        <button
          type="button"
          aria-label={zhTW.record.createTag(name)}
          disabled={create.isPending}
          onClick={() => create.mutate(name, { onSuccess: onCreated })}
          className="focus-ring press-bounce h-6 cursor-pointer rounded-full bg-sky px-3 text-micro font-bold text-primary disabled:opacity-60"
        >
          {zhTW.record.createTagLabel}
        </button>
      </div>
      {create.isError && (
        <p role="alert" className="mt-1.5 pl-1 text-micro text-error">
          {zhTW.record.createTagError}
        </p>
      )}
    </div>
  );
}
