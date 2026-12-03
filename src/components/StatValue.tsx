import { zhTW } from '@/locales/zh-TW';

type StatValueProps = {
  label: string;
  // 已格式化的字串；null 代表沒有資料，顯示「—」而不是 0
  value: string | null;
  unit?: string;
};

export function StatValue({ label, value, unit }: StatValueProps) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center">
      <span className="text-small">{label}</span>
      <span className="flex items-baseline gap-1.25 whitespace-nowrap">
        <span className="text-title phone:text-stat">{value ?? zhTW.stat.empty}</span>
        {value !== null && unit && <span className="text-small">{unit}</span>}
      </span>
    </div>
  );
}
