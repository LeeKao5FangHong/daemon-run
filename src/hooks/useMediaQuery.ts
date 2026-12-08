import { useSyncExternalStore } from 'react';

// 列印時瀏覽器改用紙張寬度判斷，版面若跟著切換，印出來的就不是畫面上這一份
const beforePrint = new Map<string, boolean>();

function matches(query: string) {
  if (window.matchMedia?.('print').matches && beforePrint.has(query))
    return beforePrint.get(query)!;
  const result = window.matchMedia?.(query).matches ?? false;
  beforePrint.set(query, result);
  return result;
}

// 目前是否符合媒體查詢；不支援的環境（測試）一律當作不符合
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia?.(query);
      list?.addEventListener('change', onChange);
      return () => list?.removeEventListener('change', onChange);
    },
    () => matches(query),
  );
}
