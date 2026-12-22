import { useErrorSfx } from '@/hooks/useErrorSfx';

import { AlertIcon } from './icons/AlertIcon';
import { useErrorToast } from './useErrorToast';

type FieldErrorProps = {
  id?: string;
  message: string;
  // 上方間距；預設讓訊息距離輸入框 8px
  className?: string;
  role?: 'alert';
  // 畫面上已經有另一則提示時，不再跳紅字小提示
  isToastOff?: boolean;
};

// 錯誤同時用圖示與文字表示，不只靠顏色（NFR-COM-06）
// 只有文字對齊輸入框中線，圖示掛在文字左側、不算進置中寬度
export function FieldError({
  id,
  message,
  className = 'mt-2',
  role,
  isToastOff = false,
}: FieldErrorProps) {
  useErrorToast(isToastOff ? undefined : message);
  useErrorSfx(message);

  return (
    <p
      id={id}
      data-field-error
      role={role}
      className={`flex justify-center px-5 text-center text-caption text-error ${className}`}
    >
      <span className="relative">
        <AlertIcon className="absolute top-1/2 right-full mr-1 size-4 -translate-y-1/2" />
        {message}
      </span>
    </p>
  );
}
