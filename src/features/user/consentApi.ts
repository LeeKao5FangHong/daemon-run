// 條款同意 API 的介面（01-member/consent.md）。Hook 只引用這個檔案，測試用 vi.spyOn(consentApi, …) 替換
import type { AgreeResponse, ConsentInput } from '@/types/api/consents';

import { httpConsentApi } from './consentApi.http';

export type ConsentApi = {
  /** 記錄同意，回傳還需要同意的條款；版本不是目前版本時丟出 terms_outdated（FR-CONS-09） */
  agree(consents: ConsentInput[]): Promise<AgreeResponse>;
};

export const consentApi: ConsentApi = httpConsentApi;
