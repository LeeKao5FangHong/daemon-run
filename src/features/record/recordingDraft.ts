import type { ActivityType } from '@/types/activity';
import { ApiError } from '@/lib/apiError';
import { isNativeApp } from '@/lib/platform';
import type {
  CreateGpsActivityRequest,
  CreatedActivityResponse,
  Pause,
} from '@/types/api/activities';
import type { EndReason } from '@/types/enums';

import { recordingApi } from './api';
import { toUploadTrack } from './liveTrack';
import { recordingStore } from './store';
import type { RecordingMeta, StoredRecording } from './types';

// 剛開始的紀錄：id 由手機產生（FR-REC-21）
export function newDraftMeta(type: ActivityType, startedAt: number, userId: string): RecordingMeta {
  return {
    id: crypto.randomUUID(),
    userId,
    type,
    startedAt,
    pauses: [],
    pausedAt: null,
    status: 'recording',
    endedAt: null,
    endReason: null,
  };
}

// 開始 GPS 紀錄並存進暫存，並請瀏覽器不要在空間不足時清掉暫存（NFR-REC-04）。
// App 存在手機檔案（store/filesystemRecordingStore.ts），不需要也不向 WebView 要求
export async function createDraft(
  type: ActivityType,
  startedAt: number,
  userId: string,
): Promise<RecordingMeta> {
  const meta = newDraftMeta(type, startedAt, userId);
  try {
    if (!isNativeApp()) void navigator.storage?.persist?.().catch(() => undefined);
  } catch {
    // 不支援時照常紀錄
  }
  try {
    await recordingStore.save(meta);
  } catch {
    // 暫存寫不進去：改用記憶體版，照常紀錄
    recordingStore.fallBack();
    await recordingStore.save(meta);
  }
  return meta;
}

// 結束時把進行中的暫停收在結束時間，並去掉長度為 0 的暫停（FR-REC-17：暫停須在紀錄範圍內）
export function endMeta(meta: RecordingMeta, endedAt: number, endReason: EndReason): RecordingMeta {
  const open: Pause[] = meta.pausedAt === null ? [] : [{ from: meta.pausedAt, to: endedAt }];
  const pauses = [...meta.pauses, ...open]
    .map((pause) => ({ from: pause.from, to: Math.min(pause.to, endedAt) }))
    .filter((pause) => pause.to > pause.from);
  return { ...meta, pauses, pausedAt: null, status: 'ended', endedAt, endReason };
}

// 扣掉暫停的時間（毫秒）
export function movingMsOf(meta: RecordingMeta): number {
  if (meta.endedAt === null) return 0;
  const paused = meta.pauses.reduce((sum, pause) => sum + pause.to - pause.from, 0);
  return meta.endedAt - meta.startedAt - paused;
}

export function toUploadRequest({ meta, points }: StoredRecording): CreateGpsActivityRequest {
  if (meta.endedAt === null || meta.endReason === null) throw new Error('紀錄尚未結束');
  return {
    id: meta.id,
    type: meta.type,
    startedAt: meta.startedAt,
    endedAt: meta.endedAt,
    endReason: meta.endReason,
    pauses: meta.pauses,
    track: toUploadTrack(points),
  };
}

// 上傳一筆已結束的紀錄；伺服器回傳成功後才刪除暫存（NFR-REC-04）。重送時沿用同一個 id（FR-REC-21）
export async function uploadDraft(
  id: string,
  // 建立紀錄頁填的標題、備註、心情、標籤
  extra: Pick<CreateGpsActivityRequest, 'title' | 'note' | 'mood' | 'tagIds'> = {},
): Promise<CreatedActivityResponse> {
  const stored = await recordingStore.load(id);
  if (!stored) throw new Error('找不到暫存的紀錄');
  const result = await recordingApi.uploadGpsActivity({ ...toUploadRequest(stored), ...extra });
  await recordingStore.remove(id);
  return result;
}

// 重送也不會成功的錯誤，收到時刪除暫存：未滿 10 分鐘（duration_too_short），
// 以及 id 屬於別人、或本人已刪除的紀錄（not_found，#103 註明前端應視為不可重送）
export function isPermanentUploadError(error: unknown): error is ApiError {
  return (
    error instanceof ApiError && (error.code === 'duration_too_short' || error.code === 'not_found')
  );
}

// 目前使用者的暫存。沒有 userId 的（舊格式）或別人的都不處理，也不刪除
export async function listOwnDrafts(userId: string): Promise<RecordingMeta[]> {
  const metas = await recordingStore.list();
  return metas.filter((meta) => meta.userId === userId);
}

// 放棄紀錄中的暫存。同時間只會有一筆在紀錄，之前殘留的也一起刪，免得下次啟動又被恢復
export async function discardRecordingDrafts(userId: string): Promise<void> {
  const metas = await listOwnDrafts(userId);
  await Promise.all(
    metas.filter((meta) => meta.status === 'recording').map((meta) => discardDraft(meta.id)),
  );
}

// 放棄或捨棄：只刪手機暫存，不呼叫後端（FR-REC-20）
export function discardDraft(id: string): Promise<void> {
  return recordingStore.remove(id);
}
