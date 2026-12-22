import type { ReactNode } from 'react';

import { CaloriesIcon } from '@/components/icons/CaloriesIcon';
import { DistanceIcon } from '@/components/icons/DistanceIcon';
import { PaceIcon } from '@/components/icons/PaceIcon';
import { TimeIcon } from '@/components/icons/TimeIcon';
import {
  formatAscentM,
  formatDistanceKm,
  formatDuration,
  formatKcal,
  formatPace,
  formatSpeedKmh,
} from '@/lib/formatActivity';
import { zhTW } from '@/locales/zh-TW';

import type { ActivityDetail } from '../types';

type DetailStatsProps = {
  activity: ActivityDetail;
  // 複製成功（true）或失敗（false）後通知頁面顯示小提示
  onCopy: (ok: boolean) => void;
};

type StatItem = { icon?: ReactNode; label: string; value: string | null; unit?: string };

// 選填資料沒有（value 為 null）就整項不顯示，不用「—」或 0 代替
function Stat({ icon, label, value, unit }: StatItem) {
  if (value === null) return null;

  return (
    <span data-stat={label} className="flex flex-col gap-1">
      <span className="flex items-center gap-1.5 text-small text-muted">
        {icon}
        {label}
      </span>
      <span className="flex items-baseline gap-1.5">
        <span className="text-stat">{value}</span>
        {unit && <span className="text-small">{unit}</span>}
      </span>
    </span>
  );
}

// 基本數據（FR-DTL-01），設計稿「紀錄詳情」的兩欄數據卡。選填的距離、配速（速度）、爬升沒有就不顯示；
// 健走、跑步顯示配速，自行車顯示速度。設計稿沒有的爬升（規格要求）接在最後。
// 整張卡可以點，點了複製「標題 數值」，每項一行
export function DetailStats({ activity, onCopy }: DetailStatsProps) {
  const { stats } = zhTW.detail;
  const { unit } = zhTW;
  const isRide = activity.type === 'ride';
  const icon = 'size-5';

  const items: StatItem[] = [
    {
      icon: <DistanceIcon className={icon} />,
      label: stats.distance,
      value: formatDistanceKm(activity.distanceM),
      unit: unit.km,
    },
    {
      icon: <TimeIcon className={icon} />,
      label: stats.time,
      value: formatDuration(activity.movingSec),
    },
    {
      icon: <PaceIcon className={icon} />,
      label: isRide ? stats.speed : stats.pace,
      value: isRide ? formatSpeedKmh(activity.avgSpeedMps) : formatPace(activity.avgSpeedMps),
      unit: isRide ? unit.speed : unit.pace,
    },
    {
      icon: <CaloriesIcon className={icon} />,
      label: stats.kcal,
      value: formatKcal(activity.kcal),
      unit: unit.kcal,
    },
    { label: stats.ascent, value: formatAscentM(activity.ascentM), unit: unit.m },
  ];

  async function copy() {
    const text = items
      .filter((item) => item.value !== null)
      .map((item) => `${item.label} ${item.value}${item.unit ? ` ${item.unit}` : ''}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      onCopy(true);
    } catch {
      onCopy(false);
    }
  }

  return (
    <button
      type="button"
      title={zhTW.detail.copyStatsHint}
      onClick={() => void copy()}
      className="focus-ring press-bounce grid cursor-pointer grid-cols-2 gap-x-4 gap-y-5 rounded-card border-2 border-primary bg-surface px-5 py-5 text-left shadow-card wide:flex-1"
    >
      {items.map((item) => (
        <Stat key={item.label} {...item} />
      ))}
    </button>
  );
}
