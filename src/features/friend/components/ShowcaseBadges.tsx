import { BadgeIcon, useBadges } from '@/features/badge';
import { zhTW } from '@/locales/zh-TW';
import { MAX_SHOWCASE_BADGES } from '@/types/api/friends';

const text = zhTW.friend;

// 徽章展示：自己挑的徽章（至多 5 枚），一排從左到右、置中；每枚大小相同
export function ShowcaseBadges({ ids }: { ids: readonly string[] }) {
  const badges = useBadges({}).data?.items;
  if (!badges) return null;
  const shown = ids
    .slice(0, MAX_SHOWCASE_BADGES)
    .flatMap((id) => badges.find((badge) => badge.id === id) ?? []);
  if (shown.length === 0) return <p className="text-small text-muted">{text.showcaseEmpty}</p>;
  // 窄版（卡片區寬度小於 540px）：三、二兩行（最多 5 枚，每枚一樣大、置中）；寬版（和電腦版視窗同寬）一排
  return (
    <ul className="flex w-full flex-wrap items-start justify-center gap-1 @min-[540px]:flex-nowrap">
      {shown.map((badge) => (
        <li
          key={badge.id}
          className="flex w-[calc((100%-0.5rem)/3)] min-w-0 flex-none @min-[540px]:w-[calc((100%-1rem)/5)] flex-col items-center gap-1 p-1"
        >
          {/* 只放圖，不顯示名稱；名稱放在無障礙標籤 */}
          <BadgeIcon src={badge.iconUrl} isEarned className="w-full" />
          <span className="sr-only">{badge.name}</span>
        </li>
      ))}
    </ul>
  );
}
