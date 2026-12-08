import { useState } from 'react';

const KEY = 'history.searchDraft';

function read(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function write(value: string) {
  try {
    sessionStorage.setItem(KEY, value);
  } catch {
    // 存不了就只保留在畫面上
  }
}

// 搜尋欄裡還沒送出的文字：邊打邊存，離開搜尋畫面或本頁後再回來仍在
export function useSearchDraft(keyword: string) {
  const [draft, setDraft] = useState(() => read() ?? keyword);
  const [applied, setApplied] = useState(keyword);
  // 套用中的關鍵字改變（例如「清除條件」）時，以它為準
  if (applied !== keyword) {
    setApplied(keyword);
    setDraft(keyword);
    write(keyword);
  }

  function save(value: string) {
    setDraft(value);
    write(value);
  }

  return [draft, save] as const;
}
