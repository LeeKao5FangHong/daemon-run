import { useEffect, useId, useState } from 'react';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { CloseIcon } from '@/components/icons/CloseIcon';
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

// 編輯好友備註的視窗（FR-FRND-11）：只有自己看得到，最多 20 字，清空儲存就是刪除
export function FriendRemarkEditor({ friendId, remark, onClose }: FriendRemarkEditorProps) {
  const [value, setValue] = useState(remark ?? '');
  const save = useSaveRemark();
  const formId = useId();
  const inputId = `${formId}-input`;
  const isValid = remarkSchema.safeParse(value).success;

  // 打開後游標直接在輸入框
  useEffect(() => document.getElementById(inputId)?.focus(), [inputId]);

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
    <Dialog
      isOpen
      tone="edit"
      title={text.edit}
      onClose={onClose}
      description={
        <form
          id={formId}
          onSubmit={handleSubmit}
          className="flex w-72 max-w-full flex-col items-center gap-2"
        >
          <TextField
            label={text.label}
            value={value}
            placeholder={text.placeholder}
            id={inputId}
            invalid={!isValid}
            className="max-w-none"
            endAdornment={
              value !== '' ? (
                <button
                  type="button"
                  aria-label={text.clear}
                  onClick={() => {
                    setValue('');
                    document.getElementById(inputId)?.focus();
                  }}
                  className="focus-ring flex size-11 cursor-pointer items-center justify-center rounded-full text-primary"
                >
                  <CloseIcon className="size-7" />
                </button>
              ) : undefined
            }
            onChange={(event) => setValue(event.target.value)}
          />
          {/* 提示與錯誤共用同一行並固定高度，輸入前後視窗大小一致 */}
          <p className={`min-h-[1.4em] text-small ${isValid ? 'text-muted' : 'text-error'}`}>
            {isValid
              ? `${text.hint}（${[...value.trim()].length} / ${MAX_REMARK_LENGTH}）`
              : text.tooLong}
          </p>
        </form>
      }
    >
      <Button type="button" variant="white" size="dialog" onClick={onClose}>
        {text.cancel}
      </Button>
      <Button
        type="submit"
        form={formId}
        variant="primary"
        size="dialog"
        disabled={!isValid || save.isPending}
      >
        {text.save}
      </Button>
    </Dialog>
  );
}
