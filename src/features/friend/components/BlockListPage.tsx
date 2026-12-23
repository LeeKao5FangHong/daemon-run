import { useNavigate } from 'react-router';

import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/Button';
import { LoadingState } from '@/components/LoadingState';
import { SceneryPageFrame } from '@/components/SceneryPageFrame';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { displayNameOf } from '../displayName';
import { useBlocked, useUnblock } from '../hooks/useFriends';
import { FriendAvatar } from './FriendAvatar';

const text = zhTW.friend.blocked;

// 黑名單（FR-FRND-14）：可以移出；移出後不會自動成為好友
export function BlockListPage() {
  const navigate = useNavigate();
  const blocked = useBlocked();
  const unblock = useUnblock();

  let body;
  if (blocked.isError) {
    body = (
      <ErrorState title={zhTW.friend.loadFailedTitle} onRetry={() => void blocked.refetch()} />
    );
  } else if (!blocked.data) {
    body = <LoadingState heightClass="min-h-[40dvh]" />;
  } else if (blocked.data.length === 0) {
    body = <EmptyState title={text.empty.title} description={text.empty.description} />;
  } else {
    body = (
      <div className="flex flex-col gap-3">
        <p className="text-center text-small text-muted">{text.unblockNote}</p>
        <ul className="flex flex-col gap-3">
          {blocked.data.map((person) => {
            const name = displayNameOf(person);
            return (
              <li
                key={person.id}
                className="flex items-center gap-3 rounded-card border-2 border-line bg-surface p-3"
              >
                <FriendAvatar look={person.look} className="size-12" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[1.125rem] leading-[1.4] font-bold">{name.primary}</p>
                  {name.secondary && (
                    <p className="truncate text-small text-muted">
                      {zhTW.friend.remark.originalName(name.secondary)}
                    </p>
                  )}
                </div>
                <Button
                  variant="white"
                  size="pill"
                  disabled={unblock.isPending}
                  onClick={() =>
                    unblock.mutate(person.id, { onSuccess: () => showToast(text.unblocked) })
                  }
                >
                  {text.unblock}
                </Button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <SceneryPageFrame
      title={text.title}
      backFallback="/friends"
      // 返回好友列表（電腦版視窗裡也有返回鍵）
      onBack={() => void navigate('/friends')}
      // 手機版標題列高度與右側讓位同「運動紀錄」，標題位置才會對齊
      hasMobileActions
      isWide
      isCreamInDialog
    >
      {/* 手機版：內容區是米白色圓角長方形（同建立紀錄的卡片）；電腦版視窗本來就是米白 */}
      <div className="max-lg:rounded-card max-lg:bg-cream max-lg:p-3">{body}</div>
    </SceneryPageFrame>
  );
}
