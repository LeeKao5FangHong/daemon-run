import googleLogo from '@/assets/brand/google-g.svg';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { zhTW } from '@/locales/zh-TW';

type ConfirmGoogleDialogProps = {
  isOpen: boolean;
  // 按「用 Google 確認」：整頁導向 Google，確認完成後回到設定頁
  onConfirm: () => void;
  onClose: () => void;
};

const text = zhTW.user.account;

// 沒有密碼的帳號在敏感操作前重新用 Google 確認，取代輸入密碼（FR-ACC-11）
export function ConfirmGoogleDialog({ isOpen, onConfirm, onClose }: ConfirmGoogleDialogProps) {
  return (
    <Dialog
      isOpen={isOpen}
      title={text.confirmGoogleTitle}
      description={text.confirmGoogleDescription}
      onClose={onClose}
    >
      <Button size="dialog" variant="white" onClick={onClose}>
        {text.cancel}
      </Button>
      <Button size="dialog" variant="danger" onClick={onConfirm}>
        <img src={googleLogo} alt="" className="size-5" />
        {text.confirmWithGoogle}
      </Button>
    </Dialog>
  );
}
