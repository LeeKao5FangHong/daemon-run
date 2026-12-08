// 資料庫值與 API 格式互轉：timestamptz ↔ epoch 毫秒、分頁 cursor。
import { EndpointError } from '../../_shared/errors.ts';

export function toEpochMs(value: string): number {
  return new Date(value).getTime();
}

export function toEpochMsOrNull(value: string | null): number | null {
  return value === null ? null : toEpochMs(value);
}

export interface Cursor {
  /** 上一頁最後一筆的排序時間（epoch 毫秒） */
  at: number;
  id: string;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** cursor 對前端是不透明字串；內容只用來接續排序位置 */
export function encodeCursor(cursor: Cursor): string {
  return btoa(`${cursor.at}.${cursor.id}`).replaceAll('=', '');
}

export function decodeCursor(value: string): Cursor {
  try {
    const [at, id] = atob(value).split('.');
    const time = Number(at);
    if (!Number.isSafeInteger(time) || !UUID_PATTERN.test(id ?? '')) throw new Error('bad cursor');
    return { at: time, id: id! };
  } catch {
    throw new EndpointError('invalid_request');
  }
}
