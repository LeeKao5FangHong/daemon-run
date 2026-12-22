// 離開前的攔截：外層（例如桌機版的置中面板，點背景或按 Esc 就關）要關閉之前，
// 先問裡面的頁面要不要攔下來。頁面有未儲存的內容時登記一個函式，
// 函式回傳 true 代表已自己處理（例如跳出確認提示窗），外層就不關
type LeaveGuard = () => boolean;

let current: LeaveGuard | null = null;

// 登記攔截函式，回傳取消登記的函式（給 useEffect 清除用）
export function setLeaveGuard(guard: LeaveGuard): () => void {
  current = guard;
  return () => {
    if (current === guard) current = null;
  };
}

// 要離開時呼叫：true 代表被攔下來了，呼叫端不要離開
export function isLeaveBlocked(): boolean {
  return current?.() ?? false;
}
