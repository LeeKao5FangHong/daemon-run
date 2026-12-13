import { zhTW } from '@/locales/zh-TW';
import type { ActivityType } from '@/types/activity';

type LiveStatsPanelProps = {
  activityType: ActivityType;
  isNight: boolean;
};

// 即時數據（Penpot 74–76），只有 GPS 模式顯示。目前沒有定位資料，顯示「—」不放假數字；#82 接上定位後傳入數值
export function LiveStatsPanel({ activityType, isNight }: LiveStatsPanelProps) {
  const copy = zhTW.workout;
  const labels = [
    `${copy.distance} ${zhTW.unit.km}`,
    activityType === 'ride' ? `${copy.speed} ${zhTW.unit.speed}` : `${copy.pace} ${zhTW.unit.pace}`,
    `${copy.ascent} ${zhTW.unit.m}`,
  ];

  return (
    <dl
      className={`grid w-full grid-cols-3 rounded-card py-3 text-center ${isNight ? 'divide-x-2 divide-surface/30 bg-overlay/50 text-surface' : 'divide-x-2 divide-primary/30 bg-surface/85'}`}
    >
      {labels.map((label) => (
        <div key={label} className="px-1">
          <dt className="text-caption">{label}</dt>
          <dd className="text-stat">{zhTW.stat.empty}</dd>
        </div>
      ))}
    </dl>
  );
}
