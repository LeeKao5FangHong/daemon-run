import { App as CapacitorApp } from '@capacitor/app';

// Android 返回鍵的攔截（#238「Android 返回鍵」）。頁面在特定狀態要自己處理返回時登記一個函式，
// 回傳 true 代表已處理，返回鍵就不再換頁。後登記的先問（例如紀錄中的頁面比外層先處理）
type BackHandler = () => boolean;

const handlers: BackHandler[] = [];

// 回傳取消登記的函式（給 useEffect 清除用）
export function addBackHandler(handler: BackHandler): () => void {
  handlers.push(handler);
  return () => {
    const index = handlers.lastIndexOf(handler);
    if (index !== -1) handlers.splice(index, 1);
  };
}

export function runBackHandlers(): boolean {
  return handlers.toReversed().some((handler) => handler());
}

// 退到背景（不是關閉 App）：紀錄中背景定位會繼續，下次打開回到同一頁
export function minimizeApp() {
  void CapacitorApp.minimizeApp().catch(() => undefined);
}
