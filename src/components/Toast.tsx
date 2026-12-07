import { useEffect } from 'react';

import { AlertIcon } from './icons/AlertIcon';
import { CheckIcon } from './icons/CheckIcon';

type ToastProps = {
  // 沒有訊息時只保留空的提示區，讓螢幕閱讀器能讀到之後出現的訊息
  message?: string;
  tone?: 'success' | 'error';
  onDismiss: () => void;
  // 預設在畫面下方；規格要求在上方顯示時用 top（例如 AC-AUTH-06）
  position?: 'top' | 'bottom';
};

const DURATION_MS = 2000;

export function Toast({ message, tone = 'success', onDismiss, position = 'bottom' }: ToastProps) {
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(onDismiss, DURATION_MS);
    return () => clearTimeout(timer);
  }, [message, onDismiss]);

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`pointer-events-none fixed inset-x-4 z-50 flex justify-center ${position === 'top' ? 'top-6' : 'bottom-6'}`}
    >
      {message && (
        <p
          className={`flex min-h-13 items-center gap-2 rounded-input px-5 py-2 text-body text-surface shadow-chip ${tone === 'error' ? 'bg-error' : 'bg-primary'}`}
        >
          {tone === 'error' ? (
            <AlertIcon className="size-5 text-surface" />
          ) : (
            <CheckIcon className="size-5 text-lime" />
          )}
          {message}
        </p>
      )}
    </div>
  );
}
