// 載入條款正文。每個檔案各自打包，打開條款時才下載，不增加首頁與登入頁的載入量（NFR-CONS-03）
import type { LegalDocument } from '@/types/legal';

import { parseLegalFile, type LegalFile } from './legalMarkdown';

const files = import.meta.glob<string>('/src/legal/*/*.md', { query: '?raw', import: 'default' });

/** 公開網頁的路徑（FR-CONS-01） */
export const LEGAL_PATHS: Record<LegalDocument, string> = {
  privacy: '/privacy',
  terms: '/terms',
  location: '/location-notice',
};

/** 一份文件的所有版本，由新到舊；第一個是目前版本 */
export async function loadLegalVersions(document: LegalDocument): Promise<LegalFile[]> {
  const loaders = Object.entries(files).filter(([path]) =>
    path.startsWith(`/src/legal/${document}/`),
  );
  const loaded = await Promise.all(loaders.map(async ([, load]) => parseLegalFile(await load())));
  return loaded.toSorted((a, b) => b.version.localeCompare(a.version));
}
