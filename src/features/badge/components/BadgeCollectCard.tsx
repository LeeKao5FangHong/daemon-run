import { zhTW } from '@/locales/zh-TW';

import { collectPercent } from '../collectPercent';

type BadgeCollectCardProps = {
  earned: number;
  total: number;
};

const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

// 收集進度（Penpot「徽章列表」）：已取得數 ÷ 全部數，右邊是圓環
export function BadgeCollectCard({ earned, total }: BadgeCollectCardProps) {
  const percent = collectPercent(earned, total);
  return (
    <div className="flex items-center justify-center gap-6 px-4 pt-1.25 pb-4.75 text-surface [filter:drop-shadow(0_2px_8px_color-mix(in_srgb,var(--color-primary)_55%,transparent))_drop-shadow(0_4px_20px_color-mix(in_srgb,var(--color-primary)_55%,transparent))]">
      <p className="text-title font-bold">{zhTW.badge.collectProgress}</p>
      <div className="relative size-28">
        <span className="sr-only">{`${zhTW.badge.collectProgress} ${percent}%`}</span>
        <svg viewBox="0 0 120 120" aria-hidden="true" className="size-full -rotate-90">
          <circle
            cx="60"
            cy="60"
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.35"
            strokeWidth="10"
          />
          <circle
            cx="60"
            cy="60"
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - percent / 100)}
          />
        </svg>
        <p
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center text-h1 font-bold"
        >
          {percent}
          <span className="text-button">%</span>
        </p>
      </div>
    </div>
  );
}
