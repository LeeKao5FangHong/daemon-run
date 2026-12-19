// iOS 的「搖動來還原」沒有網頁 API 可以關閉，整頁重新載入才會清掉可復原的輸入（issue #173）
let hasTyped = false;
document.addEventListener('input', () => (hasTyped = true), true);

/** 打過字且有網路時重新載入目前頁面。離線時不重載，否則頁面打不開 */
export function reloadToClearUndo() {
  if (!hasTyped || !navigator.onLine) return;
  window.location.reload();
}
