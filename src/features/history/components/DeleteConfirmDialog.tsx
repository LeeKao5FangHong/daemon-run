import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { useErrorSfx } from '@/hooks/useErrorSfx';
import { zhTW } from '@/locales/zh-TW';

type DeleteConfirmDialogProps = {
  isOpen: boolean;
  count: number;
  // 沒給就用「刪除 N 筆紀錄？」；詳情頁只有一筆，傳「刪除本筆紀錄？」
  title?: string;
  isDeleting: boolean;
  hasError: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

// 刪除確認（FR-EDIT-08 的「最近刪除」說明）
export function DeleteConfirmDialog({
  isOpen,
  count,
  title,
  isDeleting,
  hasError,
  onCancel,
  onConfirm,
}: DeleteConfirmDialogProps) {
  useErrorSfx(isOpen && hasError ? zhTW.history.deleteError : undefined);

  return (
    <Dialog
      isOpen={isOpen}
      tone="delete"
      title={title ?? zhTW.history.deleteTitle(count)}
      description={
        <>
          <p>{zhTW.history.deleteDescription}</p>
          {hasError && (
            <p role="alert" className="mt-2 text-error">
              {zhTW.history.deleteError}
            </p>
          )}
        </>
      }
      onClose={onCancel}
    >
      <Button size="dialog" variant="white" onClick={onCancel}>
        {zhTW.history.cancel}
      </Button>
      <Button
        size="dialog"
        variant="danger"
        data-tour="confirm-delete"
        disabled={isDeleting}
        onClick={onConfirm}
      >
        {zhTW.history.delete}
      </Button>
    </Dialog>
  );
}
