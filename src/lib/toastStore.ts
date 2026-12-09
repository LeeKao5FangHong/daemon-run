// 跨頁的小提示：離開頁面後仍要看得到的訊息放這裡，由版面上的 ToastHost 顯示
let message: string | undefined;
const listeners = new Set<() => void>();

function set(next: string | undefined) {
  message = next;
  listeners.forEach((listener) => listener());
}

export const showToast = (next: string) => set(next);
export const dismissToast = () => set(undefined);
export const getToast = () => message;

export function subscribeToast(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
