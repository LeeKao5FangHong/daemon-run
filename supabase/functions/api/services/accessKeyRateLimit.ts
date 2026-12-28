// 個人存取金鑰的速率限制（#247）：每把金鑰每分鐘最多 60 次（暫定），避免 AI 工具失控狂打 API。
// 記在 Edge Function 實例的記憶體裡（滑動視窗），多個實例各自計算，所以實際上限可能略高；
// 目的是擋住失控的迴圈，不是精確的配額。

export const ACCESS_KEY_RATE_LIMIT = 60;
export const ACCESS_KEY_RATE_WINDOW_MS = 60_000;

const hits = new Map<string, number[]>();

/** 這次請求是否在限制內；超過時不記錄這次，視窗滑過後自動恢復 */
export function allowAccessKeyRequest(keyId: string, now = Date.now()): boolean {
  const recent = (hits.get(keyId) ?? []).filter((at) => now - at < ACCESS_KEY_RATE_WINDOW_MS);
  if (recent.length >= ACCESS_KEY_RATE_LIMIT) {
    hits.set(keyId, recent);
    return false;
  }
  recent.push(now);
  hits.set(keyId, recent);
  // 順手清掉久沒用的金鑰，避免 Map 無限成長
  if (hits.size > 1000) {
    for (const [id, times] of hits) {
      if (times.every((at) => now - at >= ACCESS_KEY_RATE_WINDOW_MS)) hits.delete(id);
    }
  }
  return true;
}

export function resetAccessKeyRateLimit(): void {
  hits.clear();
}
