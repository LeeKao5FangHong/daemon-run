// 剛送去綠界付款的訂單（216-ecpay-gem-purchase design.md「返回商店的網址與結果區分」）：綠界付款頁沒有取消按鈕，
// 使用者按瀏覽器上一頁回來時網址沒有結果，靠這筆紀錄說明未完成付款。存 sessionStorage，只在這個分頁有效
const KEY = 'gemOrder:pending';

export function rememberPendingGemOrder(orderId: string): void {
  sessionStorage.setItem(KEY, orderId);
}

export function peekPendingGemOrder(): string | null {
  return sessionStorage.getItem(KEY);
}

export function clearPendingGemOrder(): void {
  sessionStorage.removeItem(KEY);
}

/** 讀出並刪除；沒有時回傳 null */
export function takePendingGemOrder(): string | null {
  const orderId = peekPendingGemOrder();
  clearPendingGemOrder();
  return orderId;
}
