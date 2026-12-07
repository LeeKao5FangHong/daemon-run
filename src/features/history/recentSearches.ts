const KEY = 'history.recentSearches';
const LIMIT = 5;

// 最近搜尋只存在這台裝置；無法讀寫 localStorage（例如隱私模式）時當作沒有
export function readRecentSearches(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function writeRecentSearches(items: string[]): string[] {
  const next = items.slice(0, LIMIT);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // 存不了就只在這次畫面保留
  }
  return next;
}

export function addRecentSearch(keyword: string) {
  writeRecentSearches([keyword, ...readRecentSearches().filter((item) => item !== keyword)]);
}
