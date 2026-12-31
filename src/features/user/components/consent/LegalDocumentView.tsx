import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { useLegalVersions } from '@/features/user/hooks/useConsent';
import { zhTW } from '@/locales/zh-TW';
import type { LegalDocument } from '@/types/legal';

import { LegalContent } from './LegalContent';

// 彈窗裡的條款：目前版本的內容，含載入與重試（NFR-COM-08）
export function LegalDocumentView({ document }: { document: LegalDocument }) {
  const { data, isError, refetch } = useLegalVersions(document);
  const current = data?.[0];

  if (isError) return <ErrorState onRetry={() => void refetch()} />;
  if (!current) return <LoadingState heightClass="min-h-40" />;
  return (
    <>
      <p className="mb-3 text-small text-muted">{zhTW.legal.version(current.version)}</p>
      <LegalContent blocks={current.blocks} isInDialog />
    </>
  );
}
