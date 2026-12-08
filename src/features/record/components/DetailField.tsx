import type { ReactNode } from 'react';

type DetailFieldProps = {
  label: string;
  // 輸入欄位的 id；給了標籤才能點選對焦
  htmlFor?: string;
  required?: boolean;
  // 標籤後面的小提示；給了 hintId，輸入欄位用 aria-describedby 指向它
  hint?: string;
  hintId?: string;
  children: ReactNode;
  // 標籤與數值並排（運動類型、心情、距離），否則標籤在上方
  inline?: boolean;
  className?: string;
};

// 唯讀欄位用灰底，和可以輸入的白底區分
export const PILL_CLASS =
  'flex h-11 min-w-0 items-center rounded-full bg-disabled px-5 text-body text-muted';

// 設計稿「建立」的欄位：藍色粗體標籤（必填加 *）與白色膠囊
export function DetailField({
  label,
  htmlFor,
  required = false,
  hint,
  hintId,
  children,
  inline = false,
  className = '',
}: DetailFieldProps) {
  const Label = htmlFor ? 'label' : 'span';
  return (
    <div
      data-field={label}
      className={`flex ${inline ? 'items-center gap-4' : 'flex-col gap-2'} ${className}`}
    >
      <div className="flex shrink-0 flex-wrap items-baseline gap-x-2 pl-5">
        <Label htmlFor={htmlFor} className="text-small font-bold">
          {label}
          {required && <span aria-hidden="true">*</span>}
        </Label>
        {hint && (
          <span id={hintId} className="text-micro text-muted">
            {hint}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

// 可輸入的白色膠囊
export const INPUT_CLASS =
  'focus-ring h-11 w-full min-w-0 rounded-full bg-surface px-5 text-body text-primary placeholder:text-placeholder';
