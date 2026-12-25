import { FRIEND_UID_LENGTH } from '@/types/api/friends';

// 前後不能再接英數字，避免從更長的數字裡切出 9 碼
const BARE_UID = new RegExp(`(?<![A-Z0-9])\\d{${FRIEND_UID_LENGTH}}(?![A-Z0-9])`);
const LABELED_UID = new RegExp(`UID\\s*[:：]?\\s*(\\d{${FRIEND_UID_LENGTH}})(?![A-Z0-9])`);
const LINK_UID = new RegExp(`[?&]UID=(\\d{${FRIEND_UID_LENGTH}})(?![A-Z0-9])`);

/**
 * 從貼上的文字裡找出 UID：整段分享文字、加好友連結或單純的 UID 都可以。
 * 依序找連結的 uid 參數、「UID：」後面的 9 碼、最後是獨立的 9 碼數字；都找不到回傳 null
 */
export function extractUid(raw: string): string | null {
  const text = raw.toUpperCase();
  return (
    LINK_UID.exec(text)?.[1] ?? LABELED_UID.exec(text)?.[1] ?? BARE_UID.exec(text)?.[0] ?? null
  );
}

/** 輸入框用：貼上或輸入的內容轉成 UID；認得出 UID 就取出那一段，否則只留數字、取前 9 碼 */
export function normalizeUidInput(raw: string): string {
  return extractUid(raw) ?? raw.replace(/\D/g, '').slice(0, FRIEND_UID_LENGTH);
}

/** 別人點了就會開到加好友頁並帶入 UID 的連結（QR code 的內容也是這個） */
export function uidLink(uid: string, origin = window.location.origin): string {
  return `${origin}/friends/add?uid=${uid}`;
}
