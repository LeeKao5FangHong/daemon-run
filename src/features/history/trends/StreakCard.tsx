import { useId } from 'react';

import { zhTW } from '@/locales/zh-TW';

type StreakCardProps = {
  currentWeeks: number;
};

// 最長連續週數列在個人紀錄清單（FR-TRD-04）
export function StreakCard({ currentWeeks }: StreakCardProps) {
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col items-center justify-center gap-2 rounded-card bg-sky p-4 shadow-card"
    >
      <h2 id={titleId} className="text-body font-bold">
        {zhTW.trends.streak}
      </h2>
      <p className="text-h1">{zhTW.trends.weeks(currentWeeks)}</p>
    </section>
  );
}
