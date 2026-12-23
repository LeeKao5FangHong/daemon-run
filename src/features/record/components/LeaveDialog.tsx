import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { zhTW } from '@/locales/zh-TW';

type LeaveDialogProps = {
  isOpen: boolean;
  title: string;
  text: string;
  onLeave: () => void;
  onStay: () => void;
};

// 建立或編輯紀錄時已有未儲存的內容，離開前的確認：左邊離開（紅字）、右邊繼續編輯
export function LeaveDialog({ isOpen, title, text, onLeave, onStay }: LeaveDialogProps) {
  return (
    <Dialog isOpen={isOpen} tone="edit" title={title} description={text} onClose={onStay}>
      <Button size="dialog" variant="white" className="text-error!" onClick={onLeave}>
        {zhTW.record.leaveConfirm}
      </Button>
      <Button size="dialog" variant="primary" onClick={onStay}>
        {zhTW.record.leaveStay}
      </Button>
    </Dialog>
  );
}
