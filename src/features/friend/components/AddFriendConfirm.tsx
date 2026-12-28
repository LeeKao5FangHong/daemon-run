import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { zhTW } from '@/locales/zh-TW';
import type { UidLookup } from '@/types/api/friends';

import { FriendAvatar } from './FriendAvatar';

const text = zhTW.friend.add.confirm;

type AddFriendConfirmProps = {
  found: UidLookup;
  isPending: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

// 好友邀請確認畫面：搜尋到對方後先看頭像與暱稱，確認才送出邀請。
// 已是好友、已送出邀請時只說明狀況，不能再送
export function AddFriendConfirm({ found, isPending, onConfirm, onClose }: AddFriendConfirmProps) {
  const { preview, relation } = found;
  const canSend = relation === 'none' || relation === 'incoming';
  return (
    <Dialog
      isOpen
      title={text.title}
      isTitleFirst
      icon={<FriendAvatar look={preview.look} className="size-20" />}
      description={
        <div className="flex flex-col items-center gap-1">
          <p className="text-button font-bold">{preview.name}</p>
          <p>{text[relation]}</p>
        </div>
      }
      onClose={onClose}
    >
      {canSend ? (
        <>
          <Button size="dialog" variant="white" onClick={onClose}>
            {text.cancel}
          </Button>
          <Button size="dialog" variant="primary" disabled={isPending} onClick={onConfirm}>
            {relation === 'incoming' ? text.accept : text.send}
          </Button>
        </>
      ) : (
        <Button size="dialog" variant="primary" onClick={onClose}>
          {text.close}
        </Button>
      )}
    </Dialog>
  );
}
