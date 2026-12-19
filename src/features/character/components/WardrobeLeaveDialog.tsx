import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { zhTW } from '@/locales/zh-TW';

const text = zhTW.character.wardrobe;

type WardrobeLeaveDialogProps = {
  isOpen: boolean;
  onDiscard: () => void;
  onStay: () => void;
};

// 離開時有未儲存的變更：詢問是否放棄（FR-CHAR-07）。第一顆按鈕取得焦點，放「繼續編輯」避免誤放棄
export function WardrobeLeaveDialog({ isOpen, onDiscard, onStay }: WardrobeLeaveDialogProps) {
  return (
    <Dialog
      isOpen={isOpen}
      tone="warning"
      title={text.leaveTitle}
      description={text.leaveDescription}
      onClose={onStay}
    >
      <Button variant="primary" size="dialog" onClick={onStay}>
        {text.leaveStay}
      </Button>
      <Button variant="danger" size="dialog" onClick={onDiscard}>
        {text.leaveDiscard}
      </Button>
    </Dialog>
  );
}
