import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { zhTW } from '@/locales/zh-TW';

type DeleteAccountDialogProps = {
  isOpen: boolean;
  onContinue: () => void;
  onClose: () => void;
};

const text = zhTW.user.account;

// 說明 30 天待刪除期，按「繼續」再輸入密碼（FR-ACC-02）。「取消」放第一顆，開啟時先拿到焦點
export function DeleteAccountDialog({ isOpen, onContinue, onClose }: DeleteAccountDialogProps) {
  return (
    <Dialog
      isOpen={isOpen}
      tone="delete"
      title={text.deleteTitle}
      description={text.deleteDescription}
      onClose={onClose}
    >
      <Button size="dialog" variant="white" onClick={onClose}>
        {text.cancel}
      </Button>
      <Button size="dialog" variant="danger" onClick={onContinue}>
        {text.continue}
      </Button>
    </Dialog>
  );
}
