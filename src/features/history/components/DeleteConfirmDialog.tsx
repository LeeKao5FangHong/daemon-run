import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { zhTW } from '@/locales/zh-TW';

type DeleteConfirmDialogProps = {
  isOpen: boolean;
  count: number;
  isDeleting: boolean;
  hasError: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

// 刪除確認（FR-EDIT-08 的「最近刪除」說明）
export function DeleteConfirmDialog({
  isOpen,
  count,
  isDeleting,
  hasError,
  onCancel,
  onConfirm,
}: DeleteConfirmDialogProps) {
  return (
    <Dialog
      isOpen={isOpen}
      tone="delete"
      title={zhTW.history.deleteTitle(count)}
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
      <Button size="dialog" variant="danger" disabled={isDeleting} onClick={onConfirm}>
        {zhTW.history.delete}
      </Button>
    </Dialog>
  );
}
