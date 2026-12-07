import type { ComponentProps } from 'react';

export type IconProps = Omit<ComponentProps<'svg'>, 'children'>;

// 顏色跟著文字色（currentColor）。預設是裝飾圖示，意思要由旁邊的文字或按鈕的 aria-label 表達（NFR-COM-06）
export function Icon({ className = 'size-6', children, ...props }: ComponentProps<'svg'>) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      {...props}
    >
      {children}
    </svg>
  );
}
