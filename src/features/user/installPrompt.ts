// 瀏覽器的「安裝 App」提示（beforeinstallprompt，目前只有 Chromium 系瀏覽器有）。
// 事件在頁面載入後很快就觸發，所以在模組載入時就開始聽，等使用者按橫幅的「看教學」再叫出來。
// 專案還沒有 PWA 設定，沒有這個事件時改顯示手動加入的說明（28-email-auth design.md Open Questions 8）

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void> };

let deferredPrompt: BeforeInstallPromptEvent | undefined;

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    // 不讓瀏覽器自己跳出提示，改由加到主畫面彈窗決定時機
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
  });
}

export function canPromptInstall(): boolean {
  return deferredPrompt !== undefined;
}

/** 叫出瀏覽器的安裝提示；一個事件只能用一次 */
export async function promptInstall(): Promise<void> {
  const event = deferredPrompt;
  deferredPrompt = undefined;
  await event?.prompt();
}
