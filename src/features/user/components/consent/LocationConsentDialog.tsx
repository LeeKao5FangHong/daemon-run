import { Button } from '@/components/Button';
import { FieldError } from '@/components/FieldError';
import { PopupDialog } from '@/components/PopupDialog';
import { generalAuthErrorMessage } from '@/features/user/authErrors';
import { useConsent, useLegalVersions } from '@/features/user/hooks/useConsent';
import { zhTW } from '@/locales/zh-TW';

import { LegalDocumentView } from './LegalDocumentView';

type LocationConsentDialogProps = {
  // 已記錄同意，接著才能向瀏覽器要定位
  onAgreed: () => void;
  onDecline: () => void;
  // 關閉鈕或 Esc：還沒決定，不改任何設定
  onClose: () => void;
};

const text = zhTW.legal;
const ERROR_ID = 'location-consent-error';

// 定位資料同意（FR-REC-26、FR-PROF-09）：開始運動與設定的 GPS 開關共用
export function LocationConsentDialog({
  onAgreed,
  onDecline,
  onClose,
}: LocationConsentDialogProps) {
  const agree = useConsent();
  // 看得到內容才能同意
  const { data } = useLegalVersions('location');

  return (
    <PopupDialog
      title={text.names.location}
      closeLabel={text.close}
      onClose={onClose}
      isFit
      footer={
        <>
          {agree.error && (
            <FieldError id={ERROR_ID} message={generalAuthErrorMessage(agree.error)} />
          )}
          <div className="flex justify-center gap-3">
            <Button size="dialog" variant="white" disabled={agree.isPending} onClick={onDecline}>
              {text.decline}
            </Button>
            <Button
              size="dialog"
              disabled={!data || agree.isPending}
              aria-describedby={agree.error ? ERROR_ID : undefined}
              onClick={() => agree.mutate(['location'], { onSuccess: onAgreed })}
            >
              {text.agree}
            </Button>
          </div>
        </>
      }
    >
      <LegalDocumentView document="location" />
    </PopupDialog>
  );
}
