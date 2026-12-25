// 個人存取金鑰 API 的介面（#247）。Hook 只引用這個檔案，測試用 vi.spyOn(accessKeysApi, …) 替換
import type {
  AccessKey,
  AccessKeyLog,
  CreateAccessKeyRequest,
  CreateAccessKeyResponse,
} from '@/types/api/accessKeys';

import { httpAccessKeysApi } from './accessKeysApi.http';

export type { AccessKey, AccessKeyLog, CreateAccessKeyRequest, CreateAccessKeyResponse };

export type AccessKeysApi = {
  /** 本人的金鑰，最新建立的在前；不含金鑰本身 */
  list(): Promise<AccessKey[]>;
  /** 回傳的 key 是明文，只有這一次拿得到；達到上限時丟出 access_key_limit_reached */
  create(input: CreateAccessKeyRequest): Promise<CreateAccessKeyResponse>;
  /** 這把金鑰最近的呼叫（最多 100 筆），最新的在前（#251） */
  listLogs(id: string): Promise<AccessKeyLog[]>;
  /** 立即失效，無法復原 */
  revoke(id: string): Promise<void>;
};

export const accessKeysApi: AccessKeysApi = httpAccessKeysApi;
