import { useId } from 'react';

import { zhTW } from '@/locales/zh-TW';

type StreakProps = {
  currentWeeks: number;
  longestWeeks: number;
};

// 最長連續週數列在個人紀錄清單（FR-TRD-04）
// 手機版：頁面內的天藍卡片
export function StreakCard({ currentWeeks }: StreakProps) {
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col items-center justify-center gap-2 rounded-card bg-sky p-4 shadow-card md:hidden"
    >
      <h2 id={titleId} className="text-body font-bold">
        {zhTW.trends.streak}
      </h2>
      <p className="text-h1">{zhTW.trends.weeks(currentWeeks)}</p>
    </section>
  );
}

// 桌機版：放在頁首，樣式參考徽章列表的「收集進度」。
// 圓環填滿比例是目前連續週數佔最長連續週數的比例
export function StreakRing({ currentWeeks, longestWeeks }: StreakProps) {
  const titleId = useId();
  const ratio = longestWeeks > 0 ? Math.min(currentWeeks / longestWeeks, 1) : 0;

  return (
    <section
      aria-labelledby={titleId}
      className="hidden items-center justify-center gap-5 pt-2 md:flex"
    >
      <h2 id={titleId} className="text-title font-bold">
        {zhTW.trends.streak}
      </h2>
      <div className="relative flex size-28 items-center justify-center">
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          className="absolute inset-0 size-full -rotate-90"
        >
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            strokeWidth="9"
            className="stroke-surface/40"
          />
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            strokeWidth="9"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray={`${ratio * 100} 100`}
            className="stroke-surface"
          />
        </svg>
        <p className="relative text-stat font-bold">{zhTW.trends.weeks(currentWeeks)}</p>
      </div>
    </section>
  );
}
