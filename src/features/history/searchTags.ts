// 搜尋欄的文字以「#」開頭代表標籤搜尋（#跑步 #河濱）。這裡把文字拆成「已完成的標籤」與「正在輸入的字」，
// 讓搜尋欄把標籤畫成一顆顆可以移除的標籤；文字本身的格式不變（網址與最近搜尋照舊）。
export type SearchParts = { tags: string[]; rest: string };

// includeLast：最後一個字也算標籤（已送出的搜尋，最後沒有空白）
export function parseSearchDraft(draft: string, includeLast = false): SearchParts {
  const text = draft.trimStart();
  if (!text.startsWith('#')) return { tags: [], rest: draft };
  const parts = text.split(/\s+/);
  const rest = includeLast || /\s$/.test(draft) ? '' : (parts.pop() ?? '');
  const tags = parts.map((part) => part.replace(/^#/, '')).filter(Boolean);
  return { tags, rest };
}

export function buildSearchDraft(tags: readonly string[], rest: string): string {
  return tags.map((tag) => `#${tag} `).join('') + rest;
}
