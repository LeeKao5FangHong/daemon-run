import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';
import { MAX_REMARK_LENGTH, remarkSchema } from '@/types/api/friends';

import { useSaveRemark } from '../hooks/useFriends';

const text = zhTW.friend.remark;

type FriendRemarkEditorProps = {
  friendId: string;
  remark: string | null;
  onClose: () => void;
};

// 編輯好友備註（FR-FRND-11）：只有自己看得到，最多 20 字，清空儲存就是刪除
export function FriendRemarkEditor({ friendId, remark, onClose }: FriendRemarkEditorProps) {
  const [value, setValue] = useState(remark ?? '');
  const save = useSaveRemark();
  const inputRef = useRef<HTMLInputElement>(null);
  // 打開編輯後游標直接在輸入框
  useEffect(() => inputRef.current?.focus(), []);
  const isValid = remarkSchema.safeParse(value).success;
  const error = isValid ? undefined : text.tooLong;

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!isValid) return;
    save.mutate(
      { friendId, remark: value },
      {
        onSuccess: () => {
          showToast(text.saved);
          onClose();
        },
        onError: () => showToast(text.tooLong, 'error'),
      },
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label={text.edit}
      className="flex flex-col gap-2 rounded-card border-2 border-line bg-surface p-3"
    >
      <TextField
        label={text.label}
        value={value}
        placeholder={text.placeholder}
        ref={inputRef}
        error={error}
        onChange={(event) => setValue(event.target.value)}
      />
      <p className="text-caption text-muted">
        {text.hint}（{[...value.trim()].length} / {MAX_REMARK_LENGTH}）
      </p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="white" size="pill" onClick={onClose}>
          {text.cancel}
        </Button>
        <Button type="submit" variant="primary" size="pill" disabled={!isValid || save.isPending}>
          {text.save}
        </Button>
      </div>
    </form>
  );
}
