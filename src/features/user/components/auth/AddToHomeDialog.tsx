import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { zhTW } from '@/locales/zh-TW';

type AddToHomeDialogProps = {
  isOpen: boolean;
  // 瀏覽器沒有安裝提示時（例如 iOS Safari）顯示手動加入的說明（設計稿 31b_Add_To_Home）
  showManualHint?: boolean;
  onAccept: () => void;
  onDismiss: () => void;
};

// 註冊成功畫面上詢問是否加到主畫面（FR-AUTH-13、設計稿 31b）。
// 按鈕順序依設計稿 31b：「稍後再說」在左。實際的安裝行為依瀏覽器而定，由 AddToHomePrompt 處理（design.md Open Questions 8）
export function AddToHomeDialog({
  isOpen,
  showManualHint = false,
  onAccept,
  onDismiss,
}: AddToHomeDialogProps) {
  const text = zhTW.auth.addToHome;

  // 尺寸照設計稿 31b（330×320）：圖示到標題 14、標題到說明 6、按鈕左右各留 16
  return (
    <Dialog
      isOpen={isOpen}
      icon={<img src="/apple-touch-icon.png" alt="" className="mb-0.5 size-16 rounded-[18px]" />}
      title={text.title}
      description={
        <div className="-mt-1.5">
          <p className="leading-6">
            {text.description[0]}
            <br />
            {text.description[1]}
          </p>
          {showManualHint && <p className="mt-2 text-xs/4.5 text-muted">{text.manualHint}</p>}
        </div>
      }
      onClose={onDismiss}
    >
      <div className="-mx-2.5 flex w-[calc(100%+1.25rem)] justify-between">
        <Button size="dialog" variant="white" onClick={onDismiss}>
          {text.dismiss}
        </Button>
        <Button size="dialog" onClick={onAccept}>
          {text.accept}
        </Button>
      </div>
    </Dialog>
  );
}
