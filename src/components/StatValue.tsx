import { zhTW } from '@/locales/zh-TW';

import { CaloriesIcon } from './icons/CaloriesIcon';
import { TimeIcon } from './icons/TimeIcon';

type StatValueProps = {
  label: string;
  // 已格式化的字串；null 代表沒有資料，顯示「—」而不是 0
  value: string | null;
  unit?: string;
  // 時間與熱量在標籤前加同字級的圖示
  kind?: 'time' | 'calories';
};

const KIND_ICON = {
  time: TimeIcon,
  calories: CaloriesIcon,
};

export function StatValue({ label, value, unit, kind }: StatValueProps) {
  const LabelIcon = kind && KIND_ICON[kind];

  return (
    <div className="flex min-w-0 flex-1 flex-col items-center">
      <span className="flex items-center gap-1 text-small whitespace-nowrap">
        {LabelIcon && <LabelIcon className="size-3.5" />}
        {label}
      </span>
      <span className="flex items-baseline gap-1.25 whitespace-nowrap">
        <span className="text-title phone:text-stat">{value ?? zhTW.stat.empty}</span>
        {value !== null && unit && <span className="text-small">{unit}</span>}
      </span>
    </div>
  );
}
