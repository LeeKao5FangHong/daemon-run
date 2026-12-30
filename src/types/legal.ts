// 條款的代碼與版本清單（01-member/consent.md）。前端與 api 函式共用，不能用 Vite 專屬語法或瀏覽器 API。
// 正文在 src/legal/<代碼>/<日期>_<描述>.md；後端讀不到那些檔案，所以版本與是否需要重新同意在這裡再列一次，
// 由 scripts/check-legal.mjs 比對兩邊一致。改版步驟見 supabase/README.md「條款改版」。
import { z } from 'zod';

export const legalDocumentSchema = z
  .enum(['privacy', 'terms', 'location'])
  .describe('privacy 隱私權政策、terms 服務條款、location 定位資料說明');
export type LegalDocument = z.infer<typeof legalDocumentSchema>;

export interface LegalVersion {
  /** 生效日 YYYY-MM-DD，與檔名的日期相同 */
  version: string;
  /** 曾同意舊版的帳號是否需要重新同意；第一版一律為 true */
  requiresConsent: boolean;
}

export type LegalVersions = Record<LegalDocument, readonly LegalVersion[]>;

/** 由舊到新；最後一個是目前版本 */
export const LEGAL_VERSIONS: LegalVersions = {
  privacy: [{ version: '2026-12-30', requiresConsent: true }],
  terms: [{ version: '2026-12-30', requiresConsent: true }],
  location: [{ version: '2026-12-30', requiresConsent: true }],
};

/** 註冊與進入 App 時要同意的兩份；定位資料說明在第一次使用 GPS 時才問 */
export const ACCOUNT_DOCUMENTS = ['privacy', 'terms'] as const satisfies readonly LegalDocument[];

export interface AgreedVersion {
  document: LegalDocument;
  version: string;
}

export function currentVersion(
  document: LegalDocument,
  versions: LegalVersions = LEGAL_VERSIONS,
): string {
  const latest = versions[document].at(-1);
  if (!latest) throw new Error(`條款沒有任何版本：${document}`);
  return latest.version;
}

/**
 * 需要同意的文件（FR-CONS-08）：最近一次標為需要重新同意的版本之後（含那一版），沒有任何同意紀錄。
 * 版本是 YYYY-MM-DD，字串比較就是日期先後。
 */
export function pendingDocuments(
  agreed: readonly AgreedVersion[],
  versions: LegalVersions = LEGAL_VERSIONS,
): LegalDocument[] {
  return legalDocumentSchema.options.filter((document) => {
    const required = versions[document].findLast((item) => item.requiresConsent)?.version;
    if (!required) return false;
    return !agreed.some((item) => item.document === document && item.version >= required);
  });
}
