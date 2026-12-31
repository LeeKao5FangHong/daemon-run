import { PopupDialog } from '@/components/PopupDialog';
import { zhTW } from '@/locales/zh-TW';
import type { LegalDocument } from '@/types/legal';

import { LegalDocumentView } from './LegalDocumentView';

type LegalDialogProps = {
  document: LegalDocument;
  onClose: () => void;
};

// 在 App 裡看條款；內容和公開網頁相同（FR-CONS-01）
export function LegalDialog({ document, onClose }: LegalDialogProps) {
  return (
    <PopupDialog
      title={zhTW.legal.names[document]}
      closeLabel={zhTW.legal.close}
      onClose={onClose}
      closeOnBackdrop
    >
      <LegalDocumentView document={document} />
    </PopupDialog>
  );
}
