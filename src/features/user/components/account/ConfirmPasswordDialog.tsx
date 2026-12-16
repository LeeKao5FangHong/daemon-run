import { useEffect, useId, useRef, useState } from 'react';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { PasswordInput } from '@/components/PasswordInput';
import { zhTW } from '@/locales/zh-TW';

type ConfirmPasswordDialogProps = {
  isOpen: boolean;
  confirmLabel: string;
  onConfirm: (password: string) => void;
  onClose: () => void;
  isSubmitting?: boolean;
  // 密碼錯誤等，顯示在密碼欄下方，對話框不關
  error?: string;
};

const text = zhTW.user.account;

// 敏感操作前重新輸入密碼（NFR-ACC-01）
export function ConfirmPasswordDialog({ isOpen, ...props }: ConfirmPasswordDialogProps) {
  return isOpen ? <PasswordDialog {...props} /> : null;
}

function PasswordDialog({
  confirmLabel,
  onConfirm,
  onClose,
  isSubmitting = false,
  error,
}: Omit<ConfirmPasswordDialogProps, 'isOpen'>) {
  const formId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [password, setPassword] = useState('');

  // Dialog 預設把焦點放在第一顆按鈕；這裡要先輸入密碼
  useEffect(() => inputRef.current?.focus(), []);

  return (
    <Dialog
      isOpen
      title={text.confirmPasswordTitle}
      description={
        <form
          id={formId}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (password) onConfirm(password);
          }}
          className="flex flex-col gap-4 text-left"
        >
          <p className="text-center">{text.confirmPasswordDescription}</p>
          <PasswordInput
            ref={inputRef}
            label={text.password}
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={error}
          />
        </form>
      }
      onClose={onClose}
    >
      <Button size="dialog" variant="white" onClick={onClose}>
        {text.cancel}
      </Button>
      <Button
        size="dialog"
        variant="danger"
        type="submit"
        form={formId}
        disabled={!password || isSubmitting}
      >
        {isSubmitting ? zhTW.auth.submitting : confirmLabel}
      </Button>
    </Dialog>
  );
}
