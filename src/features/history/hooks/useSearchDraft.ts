import { useState } from 'react';

// 搜尋欄裡還沒送出的文字：只留在本頁，離開搜尋畫面後仍在；離開本頁就清掉。
// 送出過的關鍵字在網址（FR-HIST-16），從詳情返回時仍會帶回搜尋欄
export function useSearchDraft(keyword: string) {
  const [draft, setDraft] = useState(keyword);
  const [applied, setApplied] = useState(keyword);
  // 套用中的關鍵字改變（例如「清除條件」）時，以它為準
  if (applied !== keyword) {
    setApplied(keyword);
    setDraft(keyword);
  }

  return [draft, setDraft] as const;
}
