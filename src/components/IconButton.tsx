import type { ComponentProps } from 'react';

type IconButtonProps = ComponentProps<'button'> & {
  // 只有圖示的按鈕一定要有可讀的名稱（NFR-COM-06）
  'aria-label': string;
};

export function IconButton({ type = 'button', className = '', ...props }: IconButtonProps) {
  return (
    <button
      type={type}
      className={`focus-ring press-bounce inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-primary bg-surface text-primary enabled:hover:shadow-hover disabled:cursor-not-allowed disabled:border-disabled-line disabled:bg-disabled disabled:text-disabled-text ${className}`}
      {...props}
    />
  );
}
