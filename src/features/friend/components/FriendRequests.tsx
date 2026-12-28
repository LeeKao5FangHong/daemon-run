import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { FriendError } from '../errors';
import { useAcceptRequest, useDeclineRequest, useFriendRequests } from '../hooks/useFriends';
import { FriendAvatar } from './FriendAvatar';

const text = zhTW.friend.requests;

// 收到的好友申請（跳窗）：同意就成為雙向好友，婉拒不通知對方；好友列表上「好友申請」按鈕開啟
export function FriendRequestsDialog({ onClose }: { onClose: () => void }) {
  const requests = useFriendRequests();
  const accept = useAcceptRequest();
  const decline = useDeclineRequest();

  return (
    <Dialog isOpen title={text.title} isTitleFirst closeLabel={text.close} onClose={onClose}>
      <section aria-label={text.title} className="flex w-full flex-col gap-2">
        {requests.isPending && (
          <p className="py-4 text-center text-small text-muted">{text.loading}</p>
        )}
        {requests.isError && (
          <p className="py-4 text-center text-small text-error">{text.failed}</p>
        )}
        {requests.data?.length === 0 && (
          <p className="py-4 text-center text-body text-muted">{text.empty}</p>
        )}
        <ul className="flex max-h-[50dvh] flex-col gap-2 overflow-y-auto">
          {requests.data?.map((request) => (
            <li
              key={request.id}
              className="flex flex-col gap-2 rounded-card border-2 border-primary bg-surface p-3"
            >
              <div className="flex items-center gap-3">
                <FriendAvatar look={request.fromLook} className="size-12" />
                <p className="min-w-0 flex-1 break-words text-body font-bold">
                  {text.from(request.fromName)}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="white"
                  size="pill"
                  className="flex-1"
                  disabled={decline.isPending || accept.isPending}
                  onClick={() =>
                    decline.mutate(request.id, {
                      onSuccess: () => showToast(text.declined),
                      onError: () => showToast(text.failed, 'error'),
                    })
                  }
                >
                  {text.decline}
                </Button>
                <Button
                  variant="primary"
                  size="pill"
                  className="flex-1"
                  disabled={decline.isPending || accept.isPending}
                  onClick={() =>
                    accept.mutate(request.id, {
                      onSuccess: (friend) => showToast(text.accepted(friend.remark ?? friend.name)),
                      onError: (reason) =>
                        showToast(
                          reason instanceof FriendError && reason.code === 'full'
                            ? text.full
                            : text.failed,
                          'error',
                        ),
                    })
                  }
                >
                  {text.accept}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </Dialog>
  );
}
