// 會員功能的 Query key（react-patterns.md「API 與資料取得」）
import type { LegalDocument } from '@/types/legal';

export const authKeys = {
  all: ['auth'] as const,
  session: () => ['auth', 'session'] as const,
  // 驗證信連結只能用一次；用 Query 讓重複掛載（StrictMode）共用同一個請求
  verifyEmail: (tokenHash: string) => ['auth', 'verifyEmail', tokenHash] as const,
};

export const legalKeys = {
  versions: (document: LegalDocument) => ['legal', 'versions', document] as const,
};

export const userKeys = {
  all: ['user'] as const,
  profile: () => ['user', 'profile'] as const,
  accessKeys: () => ['user', 'accessKeys'] as const,
  accessKeyLogs: (id: string) => ['user', 'accessKeys', 'logs', id] as const,
};
