import { useCallback, useRef, useState } from 'react';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { MoreIcon } from '@/components/icons/MoreIcon';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { useBlockFriend, useRemoveFriend } from '../hooks/useFriends';
import { FloatingMenu } from './FloatingMenu';

const text = zhTW.friend;

type FriendMoreMenuProps = {
  friendId: string;
  // 對話框裡顯示的名稱（有備註用備註）
  name: string;
  // 選「編輯備註」時打開備註編輯
  onEditRemark: () => void;
  onDone?: () => void;
  // 三個點改直排（好友列表用）
  isVertical?: boolean;
};

type Pending = 'remove' | 'block' | null;

// 好友卡片的「更多」：移除好友、加入黑名單，各有確認視窗說明後果（FR-FRND-12、13）
export function FriendMoreMenu({
  friendId,
  name,
  onEditRemark,
  onDone,
  isVertical = false,
}: FriendMoreMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setIsOpen(false), []);
  const [pending, setPending] = useState<Pending>(null);
  const remove = useRemoveFriend();
  const block = useBlockFriend();

  function confirm() {
    const done = (message: string) => {
      showToast(message);
      setPending(null);
      onDone?.();
    };
    if (pending === 'remove') {
      remove.mutate(friendId, { onSuccess: () => done(text.removeDialog.done) });
    } else if (pending === 'block') {
      block.mutate(friendId, { onSuccess: () => done(text.blockDialog.done) });
    }
  }

  return (
    <div>
      <button
        ref={buttonRef}
        type="button"
        aria-label={text.more.label}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="focus-ring press-bounce flex size-11 cursor-pointer items-center justify-center rounded-full text-primary max-lg:size-9"
      >
        <MoreIcon isVertical={isVertical} className="size-6" />
      </button>
      {isOpen && (
        <FloatingMenu label={text.more.label} anchorRef={buttonRef} onClose={closeMenu}>
          {(
            [
              ['remark', text.remark.edit],
              ['remove', text.more.remove],
              ['block', text.more.block],
            ] as const
          ).map(([key, label]) => (
            <li key={key} role="none">
              <button
                type="button"
                role="menuitem"
                className="focus-ring w-full cursor-pointer rounded-input px-3 py-2 text-left text-[1.125rem] leading-[1.4] font-bold hover:bg-surface-hover"
                onClick={() => {
                  setIsOpen(false);
                  if (key === 'remark') onEditRemark();
                  else setPending(key);
                }}
              >
                {label}
              </button>
            </li>
          ))}
        </FloatingMenu>
      )}
      <Dialog
        isOpen={pending !== null}
        tone="warning"
        title={pending === 'block' ? text.blockDialog.title : text.removeDialog.title}
        description={
          pending === 'block'
            ? text.blockDialog.description(name)
            : text.removeDialog.description(name)
        }
        onClose={() => setPending(null)}
      >
        <Button variant="primary" size="dialog" onClick={() => setPending(null)}>
          {pending === 'block' ? text.blockDialog.cancel : text.removeDialog.cancel}
        </Button>
        <Button variant="danger" size="dialog" onClick={confirm}>
          {pending === 'block' ? text.blockDialog.confirm : text.removeDialog.confirm}
        </Button>
      </Dialog>
    </div>
  );
}
