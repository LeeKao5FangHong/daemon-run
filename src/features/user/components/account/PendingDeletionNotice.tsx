import { Button } from '@/components/Button';
import { AlertIcon } from '@/components/icons/AlertIcon';
import { useAccount } from '@/features/user/hooks/useAccount';
import { useProfile } from '@/features/user/hooks/useProfile';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { toMonthDay } from './deletionDate';

const text = zhTW.user.account;
const GRACE_PERIOD_MS = 30 * 24 * 60 * 60 * 1000;

// 待刪除期間登入時的提示與「取消刪除」（FR-ACC-03，AC-ACC-04）。放在 App 版面底部，每一頁都看得到，不擋頁首的返回與選單。
// 刪除日期是申請時間加 30 天（account.md），依使用者時區顯示
export function PendingDeletionNotice() {
  const { profile } = useProfile();
  const { cancelDeletion } = useAccount();
  const requestedAt = profile?.deletionRequestedAt;
  if (!profile || requestedAt === null || requestedAt === undefined) return null;

  const [month, day] = toMonthDay(requestedAt + GRACE_PERIOD_MS, profile.timezone);

  return (
    <output className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-120 items-center gap-3 rounded-card border-2 border-error bg-error-soft px-4 py-3 text-primary shadow-card">
      <AlertIcon className="size-5 shrink-0 text-error" />
      <p className="flex-1 text-small font-bold">{text.pendingDeletion(month, day)}</p>
      <Button
        size="pill"
        variant="white"
        disabled={cancelDeletion.isPending}
        onClick={() =>
          cancelDeletion.mutate(undefined, { onSuccess: () => showToast(text.deletionCancelled) })
        }
      >
        {text.cancelDeletion}
      </Button>
    </output>
  );
}
