import { useState } from 'react';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { useBlockFriend, useRemoveFriend } from '../hooks/useFriends';

const text = zhTW.friend;

type FriendMoreMenuProps = {
  friendId: string;
  // 對話框裡顯示的名稱（有備註用備註）
  name: string;
  onDone?: () => void;
};

type Pending = 'remove' | 'block' | null;

// 好友卡片的「更多」：移除好友、加入黑名單，各有確認視窗說明後果（FR-FRND-12、13）
export function FriendMoreMenu({ friendId, name, onDone }: FriendMoreMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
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
    <div className="relative">
      <Button
        variant="white"
        size="pill"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        {text.more.label}
      </Button>
      {isOpen && (
        <ul
          role="menu"
          aria-label={text.more.label}
          className="absolute right-0 z-20 mt-1 flex min-w-36 flex-col rounded-card border-2 border-primary bg-surface p-1 shadow-chip"
        >
          {(
            [
              ['remove', text.more.remove],
              ['block', text.more.block],
            ] as const
          ).map(([key, label]) => (
            <li key={key} role="none">
              <button
                type="button"
                role="menuitem"
                className="focus-ring w-full cursor-pointer rounded-input px-3 py-2 text-left text-small font-bold hover:bg-surface-hover"
                onClick={() => {
                  setIsOpen(false);
                  setPending(key);
                }}
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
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
