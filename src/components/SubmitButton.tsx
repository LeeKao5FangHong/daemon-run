import type { ComponentProps } from 'react';

import { zhTW } from '@/locales/zh-TW';

import { Button } from './Button';

type SubmitButtonProps = Omit<ComponentProps<typeof Button>, 'type'> & {
  isSubmitting?: boolean;
  // 送出中顯示的文字，預設「送出中」
  submittingLabel?: string;
};

// 表單的送出按鈕：送出中時停用並標示忙碌，避免重複送出（NFR-COM-08）
export function SubmitButton({
  isSubmitting = false,
  submittingLabel = zhTW.auth.submitting,
  disabled,
  children,
  ...props
}: SubmitButtonProps) {
  return (
    <Button
      {...props}
      type="submit"
      disabled={disabled || isSubmitting}
      aria-busy={isSubmitting || undefined}
    >
      {isSubmitting ? submittingLabel : children}
    </Button>
  );
}
