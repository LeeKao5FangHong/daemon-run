import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useContext } from 'react';

import { AuthContext } from '@/features/user/authContext';
import { consentApi } from '@/features/user/consentApi';
import { authKeys, legalKeys } from '@/features/user/queryKeys';
import type { CurrentUser } from '@/lib/auth';
import { loadLegalVersions } from '@/lib/legal';
import type { ConsentInput } from '@/types/api/consents';
import { currentVersion, type LegalDocument } from '@/types/legal';

/** 使用者現在看到的版本，送出同意時一起帶上（FR-CONS-09） */
export const toConsentInputs = (documents: readonly LegalDocument[]): ConsentInput[] =>
  documents.map((document) => ({ document, version: currentVersion(document) }));

/** 從待同意清單拿掉剛同意的文件 */
export const withoutPending = (
  user: CurrentUser,
  agreed: readonly LegalDocument[],
): CurrentUser => ({
  ...user,
  pendingConsents: user.pendingConsents?.filter((document) => !agreed.includes(document)),
});

/** 帳號還沒同意定位資料說明：同意前不讀取定位（FR-REC-26、FR-PROF-09） */
export function useNeedsLocationConsent(): boolean {
  // 沒有登入狀態時（測試）當作已同意
  return useContext(AuthContext)?.user?.pendingConsents?.includes('location') ?? false;
}

/** 送出同意；成功後更新登入狀態，畫面跟著放行 */
export function useConsent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (documents: readonly LegalDocument[]) =>
      consentApi.agree(toConsentInputs(documents)),
    // 沒有網路時也要送出並立刻失敗，不要停在等待連線（AC-REC-37）
    networkMode: 'always',
    onSuccess: ({ pendingConsents }) =>
      queryClient.setQueryData<CurrentUser | null>(authKeys.session(), (user) =>
        user ? { ...user, pendingConsents } : user,
      ),
  });
}

/** 一份條款的所有版本，由新到舊；打開時才載入（NFR-CONS-03） */
export function useLegalVersions(document: LegalDocument) {
  return useQuery({
    queryKey: legalKeys.versions(document),
    queryFn: () => loadLegalVersions(document),
    staleTime: Infinity,
    networkMode: 'always',
  });
}
