import { useEffect, useRef, useState } from 'react';

import { useErrorSfx } from '@/hooks/useErrorSfx';

import { AlertIcon } from './icons/AlertIcon';
import { CheckIcon } from './icons/CheckIcon';

type ToastProps = {
  // 沒有訊息時只保留空的提示區，讓螢幕閱讀器能讀到之後出現的訊息
  message?: string;
  tone?: 'success' | 'error';
  onDismiss: () => void;
  durationMs?: number;
  // 預設在畫面下方；規格要求在上方顯示時用 top（例如 AC-AUTH-06）
  position?: 'top' | 'bottom';
  // 從畫面上緣滑下來，消失時滑回去
  isDropIn?: boolean;
};

const DURATION_MS = 5000;
// 消失時淡出的時間
const FADE_MS = 700;

export function Toast({
  message,
  tone = 'success',
  onDismiss,
  durationMs = DURATION_MS,
  position = 'bottom',
  isDropIn = false,
}: ToastProps) {
  // 訊息被清掉後，先留著最後一則並慢慢淡出，淡完才移除
  const [last, setLast] = useState<{ message: string; tone: 'success' | 'error' }>();
  const [hasEntered, setHasEntered] = useState(false);
  if (message && (last?.message !== message || last.tone !== tone)) setLast({ message, tone });
  const shown = message ? { message, tone } : last;
  useErrorSfx(tone === 'error' ? message : undefined);

  useEffect(() => {
    if (!message) return undefined;
    const frame = requestAnimationFrame(() => setHasEntered(true));
    const timer = setTimeout(onDismiss, durationMs);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [message, onDismiss, durationMs]);

  useEffect(() => {
    if (message) return undefined;
    const timer = setTimeout(() => {
      setLast(undefined);
      setHasEntered(false);
    }, FADE_MS);
    return () => clearTimeout(timer);
  }, [message]);

  // 放到最上層：彈出面板開著時，提示才不會被蓋住
  const regionRef = useRef<HTMLDivElement>(null);
  const hasContent = Boolean(shown);
  useEffect(() => {
    const region = regionRef.current;
    if (!hasContent || !region?.showPopover) return undefined;
    region.setAttribute('popover', 'manual');
    region.showPopover();
    return () => region.removeAttribute('popover');
  }, [hasContent, message]);

  const isVisible = Boolean(message) && hasEntered;

  return (
    <div
      ref={regionRef}
      role={tone === 'error' ? 'alert' : 'status'}
      // popover 預設 inset: 0，上下兩邊都要明確指定
      className={`pointer-events-none fixed inset-x-4 z-50 m-0 flex w-auto justify-center overflow-visible border-0 bg-transparent p-0 ${position === 'top' ? 'top-6 bottom-auto' : 'top-auto bottom-[calc(1.5rem+var(--toast-lift,0px))]'}`}
    >
      {shown && (
        <p
          className={`flex h-13 items-center gap-2 rounded-full px-6 text-body font-bold shadow-chip transition-[opacity,translate] ease-out motion-reduce:transition-none ${isDropIn && !isVisible ? '-translate-y-20' : ''} ${isVisible ? 'opacity-100 duration-200' : 'opacity-0 duration-700'} ${shown.tone === 'error' ? 'bg-error text-white' : 'bg-primary text-surface'}`}
        >
          {shown.tone === 'error' ? (
            <AlertIcon className="size-5 text-white" />
          ) : (
            <CheckIcon className="size-6 text-surface" />
          )}
          {shown.message}
        </p>
      )}
    </div>
  );
}
