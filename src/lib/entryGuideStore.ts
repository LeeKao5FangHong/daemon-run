// 入口引導的狀態（FR-EDIT-15～18）：刪除、儲存編輯成功時提出，版面在對應頁面顯示。
// 「看過了」暫定依帳號存在這台裝置；要存在後端哪裡、由哪個 API 讀寫還在 record-edit.md「待討論」，
// 決定後只換 hasSeen、markSeen。
import { useEffect, useSyncExternalStore } from 'react';

export type EntryGuideKind = 'recentlyDeleted' | 'editHistory';

// 沒有 shownTo：已提出、還沒顯示；有：正在對那個帳號顯示
type Guides = Partial<Record<EntryGuideKind, { shownTo?: string }>>;

const storageKey = (userId: string) => `daemon-run:entry-guide:v1:${userId}`;
const listeners = new Set<() => void>();
// 無法讀寫 localStorage（例如隱私模式）時，至少這次開啟期間不重複出現
const seenInMemory = new Set<string>();
let guides: Guides = {};

function set(next: Guides) {
  guides = next;
  listeners.forEach((listener) => listener());
}

function readSeen(userId: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey(userId)) ?? '[]');
    return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function hasSeen(userId: string, kind: EntryGuideKind) {
  return seenInMemory.has(`${userId}:${kind}`) || readSeen(userId).includes(kind);
}

function markSeen(userId: string, kind: EntryGuideKind) {
  seenInMemory.add(`${userId}:${kind}`);
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify([...readSeen(userId), kind]));
  } catch {
    // 寫不進去就只記在記憶體
  }
}

export function requestEntryGuide(kind: EntryGuideKind) {
  if (!guides[kind]) set({ ...guides, [kind]: {} });
}

export function dismissEntryGuide(kind: EntryGuideKind) {
  set({ ...guides, [kind]: undefined });
}

/** 「清除導覽紀錄」：這台裝置上所有帳號的「看過了」都清掉 */
export function clearSeenGuides() {
  seenInMemory.clear();
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(storageKey('')))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    // 讀不到就只清記憶體
  }
  set({});
}

/** 測試用：清掉還沒關閉的引導與記憶體裡的紀錄 */
export function resetEntryGuides() {
  seenInMemory.clear();
  set({});
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => void listeners.delete(onChange);
}

/** isOnPage：目前在這個引導該出現的頁面。一顯示就算看過，各帳號只出現一次 */
export function useEntryGuide(kind: EntryGuideKind, userId: string | undefined, isOnPage: boolean) {
  const guide = useSyncExternalStore(subscribe, () => guides[kind]);

  useEffect(() => {
    if (!isOnPage || !userId || !guide || guide.shownTo) return;
    if (hasSeen(userId, kind)) {
      dismissEntryGuide(kind);
      return;
    }
    markSeen(userId, kind);
    set({ ...guides, [kind]: { shownTo: userId } });
  }, [guide, isOnPage, kind, userId]);

  return isOnPage && userId !== undefined && guide?.shownTo === userId;
}
