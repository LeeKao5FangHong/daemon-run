import { BadgeProgressBar } from '@/components/BadgeProgressBar';
import { BottomSheet } from '@/components/BottomSheet';
import { CloseIcon } from '@/components/icons/CloseIcon';
import { formatDate } from '@/lib/formatActivity';
import { zhTW } from '@/locales/zh-TW';

import type { Badge } from '../types';
import { BadgeIcon } from './BadgeIcon';
import { BadgeName } from './BadgeName';

type BadgeDetailModalProps = {
  badge: Badge;
  onClose: () => void;
};

const copy = zhTW.badge;

// 說明卡依 Penpot「詳細」「63 未獲得」：大圖示、名稱、說明；
// 已取得顯示獲得日期，未取得顯示「尚未獲得」與目前進度（FR-BADGE-03）
export function BadgeDetailModal({ badge, onClose }: BadgeDetailModalProps) {
  const isEarned = badge.earnedAt !== null;
  // 沒有進度資料（例如單次條件）時當作 0，所以未取得的徽章都顯示「目前 / 目標」
  const progress = badge.progress ?? 0;
  const goal =
    badge.target !== null && badge.unit !== null
      ? { target: badge.target, text: copy.progress(progress, badge.target, copy.unit[badge.unit]) }
      : null;

  return (
    // 徽章放大後視窗只往上長：用 top、bottom 把置中的視窗往上移放大量的一半（不用 translate，會和進出場動畫打架而跳一下），底邊位置不變
    <BottomSheet
      isPage
      pageClassName="-top-8 bottom-8 lg:max-w-100"
      title={badge.name}
      onCancel={onClose}
    >
      <div className="flex flex-col items-center gap-3 overflow-y-auto px-6 pb-4 text-center">
        <button
          type="button"
          aria-label={copy.detail.close}
          onClick={onClose}
          className="flex size-10 cursor-pointer items-center justify-center self-end rounded-full outline-hidden"
        >
          <CloseIcon />
        </button>
        <BadgeIcon src={badge.iconUrl} isEarned={isEarned} className="size-52" />
        {!isEarned && (
          <p className="rounded-full bg-disabled px-3 py-1 text-small font-bold text-muted">
            {copy.detail.lockedLabel}
          </p>
        )}
        <div className="w-full border-y-2 border-primary/10 py-2">
          <p className="text-title font-bold">
            <BadgeName name={badge.name} />
          </p>
        </div>
        <dl className="w-full text-left">
          <dt className="text-small font-bold text-primary/50">{copy.detail.condition}</dt>
          <dd className="mb-3 text-body">{badge.description}</dd>
          {!isEarned && goal && (
            <>
              <dt className="text-small font-bold text-primary/50">{copy.detail.progress}</dt>
              <dd className="flex flex-col gap-1.5 text-body">
                <span>{goal.text}</span>
                <BadgeProgressBar current={progress} target={goal.target} label={goal.text} />
              </dd>
            </>
          )}
        </dl>
        {isEarned && (
          <p className="w-full border-t-2 border-primary/10 pt-3 text-xs text-primary/35 night:text-primary/70">
            {copy.earnedAt(formatDate(badge.earnedAt!))}
          </p>
        )}
      </div>
    </BottomSheet>
  );
}
