import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { zhTW } from '@/locales/zh-TW';

type AddToHomeDialogProps = {
  isOpen: boolean;
  onAccept: () => void;
  onDismiss: () => void;
};

// 建立角色完成、進入首頁時詢問是否加到主畫面（FR-AUTH-13）。
// 實際的安裝行為依瀏覽器而定，由使用這個元件的頁面處理（design.md Open Questions 8）
export function AddToHomeDialog({ isOpen, onAccept, onDismiss }: AddToHomeDialogProps) {
  const text = zhTW.auth.addToHome;

  return (
    <Dialog isOpen={isOpen} title={text.title} description={text.description} onClose={onDismiss}>
      <Button size="dialog" onClick={onAccept}>
        {text.accept}
      </Button>
      <Button size="dialog" variant="white" onClick={onDismiss}>
        {text.dismiss}
      </Button>
    </Dialog>
  );
}
