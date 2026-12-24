import { App as CapacitorApp } from '@capacitor/app';

import { minimizeApp, runBackHandlers } from '@/lib/backHandlers';
import { isLeaveBlocked } from '@/lib/leaveGuard';
import { isAndroidApp } from '@/lib/platform';

// 首頁與登入前的入口：再按返回就退到背景，不關閉 App（#238「首頁退到背景」）
const ROOT_PATHS = new Set(['/', '/welcome']);

// 最上層的視窗（Dialog、BottomSheet、選單）：和按 Esc 一樣送出 cancel，由視窗自己決定怎麼關。
// 當作頁面用的面板（data-page-sheet，不是模態）排在模態視窗之後
export function closeTopDialog(root: ParentNode = document): boolean {
  const dialogs = [...root.querySelectorAll<HTMLDialogElement>('dialog[open]')];
  const top =
    dialogs.findLast((dialog) => !dialog.hasAttribute('data-page-sheet')) ?? dialogs.at(-1);
  if (!top) return false;
  const event = new Event('cancel', { cancelable: true });
  top.dispatchEvent(event);
  if (!event.defaultPrevented) top.close();
  return true;
}

type BackContext = {
  canGoBack: boolean;
  pathname: string;
  goBack: () => void;
};

// 依序：關掉最上層的視窗 → 頁面自己處理（例如紀錄中退到背景）→ 有未儲存內容時提示 →
// 首頁或沒有上一頁時退到背景 → 回上一頁
export function handleAndroidBack({ canGoBack, pathname, goBack }: BackContext) {
  if (closeTopDialog()) return;
  if (runBackHandlers()) return;
  if (isLeaveBlocked()) return;
  if (!canGoBack || ROOT_PATHS.has(pathname)) {
    minimizeApp();
    return;
  }
  goBack();
}

// Android 返回鍵（網頁、iOS 不做事）。登記後 Capacitor 不再自己回上一頁或關閉 App。回傳停止監聽的函式
export function listenAndroidBackButton(getPathname: () => string): () => void {
  if (!isAndroidApp()) return () => undefined;
  const listener = CapacitorApp.addListener('backButton', ({ canGoBack }) =>
    handleAndroidBack({ canGoBack, pathname: getPathname(), goBack: () => window.history.back() }),
  );
  return () => {
    void listener.then((handle) => handle.remove());
  };
}
