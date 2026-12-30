import type { ReactNode } from 'react';
import { useLocation } from 'react-router';

import { ConsentPage, useAuth } from '@/features/user';
import { ACCOUNT_DOCUMENTS } from '@/types/legal';

import { AuthBackground } from './AuthBackground';

// 有需要同意的隱私權政策或服務條款時，改顯示同意畫面（FR-CONS-05）。
// 不換網址，同意後直接出現原本的頁面；運動計時中不擋（FR-CONS-07）
export function ConsentGate({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const documents = ACCOUNT_DOCUMENTS.filter((document) =>
    user?.pendingConsents?.includes(document),
  );

  if (!user?.hasProfile || documents.length === 0 || pathname.startsWith('/workout/live/')) {
    return children;
  }
  return (
    <AuthBackground>
      <ConsentPage documents={documents} />
    </AuthBackground>
  );
}
