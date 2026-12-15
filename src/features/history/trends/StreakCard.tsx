import { useId } from 'react';

import { zhTW } from '@/locales/zh-TW';

type StreakProps = {
  currentWeeks: number;
  longestWeeks: number;
};

// 最長持續週數列在個人紀錄清單（FR-TRD-04）
// 手機版：頁面內的天藍卡片
export function StreakCard({ currentWeeks }: StreakProps) {
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      // 捲過這張卡片後，週數改顯示在標題右邊（PageFrame）
      data-collapse-target
      className="flex items-center justify-between gap-3 rounded-card border-[5px] border-sky p-4 md:hidden"
    >
      <h2 id={titleId} className="text-body font-bold">
        {zhTW.trends.streak}
      </h2>
      <p className="text-h1">{zhTW.trends.weeks(currentWeeks)}</p>
    </section>
  );
}

// 桌機版：放在頁首，樣式同徽章列表的「收集進度」（BadgeCollectCard）。
// 圓環填滿比例是目前持續週數佔最長持續週數的比例
export function StreakRing({ currentWeeks, longestWeeks }: StreakProps) {
  const titleId = useId();
  const ratio = longestWeeks > 0 ? Math.min(currentWeeks / longestWeeks, 1) : 0;

  return (
    <section
      aria-labelledby={titleId}
      className="hidden items-center justify-center gap-6 px-4 pt-1.25 pb-4.75 text-surface [filter:drop-shadow(0_2px_8px_color-mix(in_srgb,var(--color-primary)_55%,transparent))_drop-shadow(0_4px_20px_color-mix(in_srgb,var(--color-primary)_55%,transparent))] md:flex"
    >
      <h2 id={titleId} className="text-title font-bold">
        {zhTW.trends.streak}
      </h2>
      <div className="relative flex size-28 items-center justify-center">
        <svg
          aria-hidden="true"
          viewBox="0 0 120 120"
          className="absolute inset-0 size-full -rotate-90"
        >
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.35"
            strokeWidth="10"
          />
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke="currentColor"
            strokeWidth="10"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray={`${ratio * 100} 100`}
          />
        </svg>
        <p className="relative text-h1 font-bold">{zhTW.trends.weeks(currentWeeks)}</p>
      </div>
    </section>
  );
}
