import { formatAscentM, formatDistanceKm, formatPace, formatSpeedKmh } from '@/lib/formatActivity';
import { zhTW } from '@/locales/zh-TW';
import type { ActivityType } from '@/types/activity';

type LiveStatsPanelProps = {
  activityType: ActivityType;
  isNight: boolean;
  distanceM: number | null;
  // 平均速度＝距離 ÷ 扣掉暫停的時間；還沒有距離時為 null
  avgSpeedMps: number | null;
  // 裝置沒有提供高度時為 null，顯示「—」（FR-REC-08）
  ascentM: number | null;
};

// 即時數據（Penpot 74–76，FR-REC-08）：距離、配速（自行車為速度）、爬升；不顯示熱量
export function LiveStatsPanel({
  activityType,
  isNight,
  distanceM,
  avgSpeedMps,
  ascentM,
}: LiveStatsPanelProps) {
  const copy = zhTW.workout;
  const isRide = activityType === 'ride';
  const stats = [
    { label: `${copy.distance} ${zhTW.unit.km}`, value: formatDistanceKm(distanceM) },
    isRide
      ? { label: `${copy.speed} ${zhTW.unit.speed}`, value: formatSpeedKmh(avgSpeedMps) }
      : { label: `${copy.pace} ${zhTW.unit.pace}`, value: formatPace(avgSpeedMps) },
    { label: `${copy.ascent} ${zhTW.unit.m}`, value: formatAscentM(ascentM) },
  ];

  return (
    <dl
      className={`grid w-full grid-cols-3 rounded-card py-3 text-center ${isNight ? 'divide-x-2 divide-white/30 bg-overlay/50 text-white' : 'divide-x-2 divide-primary/30 bg-surface/85 night:divide-white/30 night:bg-overlay/50 night:text-white'}`}
    >
      {stats.map(({ label, value }) => (
        <div key={label} className="px-1">
          <dt className="text-caption">{label}</dt>
          <dd className="text-stat tabular-nums">{value ?? zhTW.stat.empty}</dd>
        </div>
      ))}
    </dl>
  );
}
