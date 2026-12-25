// 搜尋欄的文字以「#」開頭代表標籤搜尋（#跑步 #河濱）。這裡把文字拆成「已完成的標籤」與「正在輸入的字」，
// 讓搜尋欄把標籤畫成一顆顆可以移除的標籤；文字本身的格式不變（網址與最近搜尋照舊）。
export type SearchParts = { tags: string[]; rest: string };

// 前面連續以「#」開頭的字是標籤，標籤後面接的字（例如 #跑步 河濱）是一般關鍵字，留在輸入框裡，不會變成標籤。
// includeLast：最後一個字也算標籤（已送出的搜尋，最後沒有空白）
export function parseSearchDraft(draft: string, includeLast = false): SearchParts {
  let text = draft.trimStart();
  const tags: string[] = [];
  if (!text.startsWith('#')) return { tags, rest: draft };
  for (;;) {
    const match = /^#(\S*)(\s+|$)/.exec(text);
    if (!match) break;
    // 最後一個字還沒輸入完（後面沒有空白）：除非是已送出的搜尋，否則留在輸入框
    if (match[2] === '' && !includeLast) break;
    if (match[1]) tags.push(match[1]);
    text = text.slice(match[0].length);
  }
  return { tags, rest: text };
}

export function buildSearchDraft(tags: readonly string[], rest: string): string {
  return tags.map((tag) => `#${tag} `).join('') + rest;
}
