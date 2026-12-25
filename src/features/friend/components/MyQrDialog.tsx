import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { QrCode } from '@/components/QrCode';
import { useProfile } from '@/features/user';
import { zhTW } from '@/locales/zh-TW';

import { uidLink } from '../uidText';

const text = zhTW.friend.add;

type MyQrDialogProps = {
  uid: string;
  onClose: () => void;
};

/** 我的好友 QR code：內容是帶 UID 的加好友連結，掃到就會開到加好友頁 */
export function MyQrDialog({ uid, onClose }: MyQrDialogProps) {
  const { profile } = useProfile();
  return (
    <Dialog
      isOpen
      title={text.qrDialogTitle}
      isTitleFirst
      description={text.qrDialogHint}
      onClose={onClose}
    >
      <div className="flex flex-col items-center gap-2">
        <QrCode
          value={uidLink(uid)}
          label={text.qrAlt}
          className="size-56 max-w-full"
          // 中間放 App 圖示
          logoSrc="/favicon.svg"
        />
        {profile && <p className="text-button font-bold">{profile.nickname}</p>}
      </div>
      <Button size="dialog" variant="white" onClick={onClose}>
        {text.qrClose}
      </Button>
    </Dialog>
  );
}
