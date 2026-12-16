import type { CreateGpsActivityRequest, CreatedActivityResponse } from '@/types/api/activities';

import { httpRecordingApi } from './api.http';

export type RecordingApi = {
  // 結束 GPS 即時紀錄時一次上傳；同一個 id 重送回傳已建立的結果（FR-REC-16、21）
  uploadGpsActivity(input: CreateGpsActivityRequest): Promise<CreatedActivityResponse>;
};

export const recordingApi: RecordingApi = httpRecordingApi;
