// 欄位出錯時的小提示：內容同紅字，整個 App 共用一則
type ErrorToast = { message: string; seq: number } | undefined;

let toast: ErrorToast;
let seq = 0;
const listeners = new Set<() => void>();

function set(next: ErrorToast) {
  toast = next;
  listeners.forEach((listener) => listener());
}

export const getErrorToast = () => toast;
// seq 讓同一句再出現時重新計時
export const showErrorToast = (message: string) => set({ message, seq: (seq += 1) });
export const dismissErrorToast = () => set(undefined);

export function subscribeErrorToast(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
