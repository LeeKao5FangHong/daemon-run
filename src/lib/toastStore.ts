// 跨頁的小提示：離開頁面後仍要看得到的訊息放這裡，由版面上的 ToastHost 顯示
let message: string | undefined;
let tone: ToastTone = 'success';
const listeners = new Set<() => void>();

export type ToastTone = 'success' | 'error';

function set(next: string | undefined, nextTone: ToastTone = 'success') {
  message = next;
  tone = nextTone;
  listeners.forEach((listener) => listener());
}

// tone 'error' 顯示紅色並播放錯誤音效
export const showToast = (next: string, nextTone: ToastTone = 'success') => set(next, nextTone);
export const dismissToast = () => set(undefined);
export const getToast = () => message;
export const getToastTone = () => tone;

export function subscribeToast(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
