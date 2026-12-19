import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { zhTW } from '@/locales/zh-TW';

import { AddToHomeIcon } from './AddToHomeIcon';
import { AddToHomeSteps } from './AddToHomeSteps';

type AddToHomeDialogProps = {
  isOpen: boolean;
  // 瀏覽器沒有安裝提示時（例如 iOS Safari）顯示手動加入的說明（設計稿 31b_Add_To_Home）
  showManualHint?: boolean;
  onAccept: () => void;
  onDismiss: () => void;
};

// 建立角色完成、進入首頁時詢問是否加到主畫面（FR-AUTH-13）。
// 按鈕順序依設計稿 31b：「稍後再說」在左。實際的安裝行為依瀏覽器而定，由 AddToHomePrompt 處理（design.md Open Questions 8）
export function AddToHomeDialog({
  isOpen,
  showManualHint = false,
  onAccept,
  onDismiss,
}: AddToHomeDialogProps) {
  const text = zhTW.auth.addToHome;

  return (
    <Dialog
      isOpen={isOpen}
      icon={<AddToHomeIcon />}
      title={text.title}
      description={
        <>
          {text.description[0]}
          <br />
          {text.description[1]}
          {showManualHint && <AddToHomeSteps />}
        </>
      }
      onClose={onDismiss}
    >
      <Button size="dialog" variant="white" onClick={onDismiss}>
        {text.dismiss}
      </Button>
      <Button size="dialog" onClick={onAccept}>
        {text.accept}
      </Button>
    </Dialog>
  );
}
