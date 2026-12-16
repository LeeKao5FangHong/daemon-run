import type { CreatedActivityResponse } from '@/types/api/activities';

import { httpRecordingApi } from './api.http';
import type { GpsUploadRequest } from './types';

export type RecordingApi = {
  // 結束 GPS 即時紀錄時一次上傳；同一個 id 重送回傳已建立的結果（FR-REC-16、21）
  uploadGpsActivity(input: GpsUploadRequest): Promise<CreatedActivityResponse>;
};

export const recordingApi: RecordingApi = httpRecordingApi;
