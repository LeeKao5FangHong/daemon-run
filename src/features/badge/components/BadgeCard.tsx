import { formatDate } from '@/lib/formatActivity';
import { zhTW } from '@/locales/zh-TW';

import type { Badge } from '../types';
import { BadgeIcon } from './BadgeIcon';
import { BadgeName } from './BadgeName';
import { BadgeNewMark } from './BadgeNewMark';

type BadgeCardProps = {
  badge: Badge;
  onSelect: (badge: Badge) => void;
  // grid：圖鑑，圖示加名稱；list：清單，圖示在左、名稱與說明在右
  layout?: 'grid' | 'list';
  // 剛取得、還沒看過：徽章右上帶 NEW
  isNew?: boolean;
};

const copy = zhTW.badge;

export function BadgeCard({ badge, onSelect, layout = 'grid', isNew = false }: BadgeCardProps) {
  const isEarned = badge.earnedAt !== null;
  const label = `${copy.cardLabel(badge.name, isEarned)}${isNew ? `，${copy.newLabel}` : ''}`;
  const icon = (
    <span className={`relative block shrink-0 ${layout === 'grid' ? 'w-full' : 'size-20'}`}>
      <BadgeIcon src={badge.iconUrl} isEarned={isEarned} isLazy className="block w-full" />
      {isNew && (
        <BadgeNewMark
          className={layout === 'grid' ? 'size-10' : 'size-8'}
          style={{ animationDelay: '0s' }}
        />
      )}
    </span>
  );

  if (layout === 'list') {
    return (
      <button
        type="button"
        aria-label={label}
        onClick={() => onSelect(badge)}
        className="focus-ring press-bounce flex w-full cursor-pointer items-center gap-4 rounded-xl bg-surface px-4 py-3 text-left shadow-chip enabled:hover:shadow-hover"
      >
        {icon}
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-button font-bold text-primary">
            <BadgeName name={badge.name} />
          </span>
          <span className="text-small text-primary">{badge.description}</span>
          <span className="self-end text-xs text-primary/35">
            {isEarned ? copy.earnedAt(formatDate(badge.earnedAt!)) : copy.notEarnedYet}
          </span>
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => onSelect(badge)}
      className="focus-ring press-bounce flex h-full min-h-40 w-full cursor-pointer flex-col items-center gap-1 rounded-xl bg-surface p-2 text-center shadow-chip enabled:hover:shadow-hover"
    >
      {icon}
      {/* 徽章下方剩下的空間，名稱在裡面水平、垂直置中 */}
      <span className="flex w-full flex-1 items-center justify-center">
        <span className="line-clamp-2 text-small leading-tight font-bold text-primary">
          <BadgeName name={badge.name} />
        </span>
      </span>
    </button>
  );
}
