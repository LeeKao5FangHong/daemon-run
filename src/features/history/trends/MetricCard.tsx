import { useId } from 'react';

type MetricCardProps = {
  label: string;
  value: string;
  unit?: string;
  // 與上一期的差異文字，不用顏色表達好壞
  change: string;
};

// 白色總量卡片裡的一格（Penpot「15_Records_Overview」：大數字；分隔線淡化為 10%）
export function MetricCard({ label, value, unit, change }: MetricCardProps) {
  const labelId = useId();

  return (
    <section
      aria-labelledby={labelId}
      className="min-w-0 border-primary/10 px-3 py-2 even:border-l-2"
    >
      <h3 id={labelId} className="text-small font-bold">
        {label}
      </h3>
      <p className="flex items-baseline gap-1">
        <span className="text-stat">{value}</span>
        {unit && <span className="text-small">{unit}</span>}
      </p>
      <p className="text-small text-muted">{change}</p>
    </section>
  );
}
