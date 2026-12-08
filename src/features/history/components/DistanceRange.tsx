import { zhTW } from '@/locales/zh-TW';

type DistanceRangeProps = {
  // 公里
  min: number;
  max: number;
  limit: number;
  onChange: (min: number, max: number) => void;
};

// 兩個滑桿疊在一起，只有圓鈕接收點擊
const INPUT_CLASS =
  'range-thumb pointer-events-none absolute inset-0 w-full appearance-none bg-transparent';

export function DistanceRange({ min, max, limit, onChange }: DistanceRangeProps) {
  const percent = (value: number) => `${(value / limit) * 100}%`;

  return (
    <div className="relative h-7">
      <span aria-hidden="true" className="absolute inset-x-3 top-3 h-1.5 rounded-full bg-line">
        <span
          className="absolute inset-y-0 bg-primary"
          style={{ left: percent(min), right: percent(limit - max) }}
        />
      </span>
      <input
        type="range"
        aria-label={zhTW.history.filterSheet.minDistance}
        min={0}
        max={limit}
        step={0.1}
        value={min}
        onChange={(event) => onChange(Math.min(Number(event.target.value), max), max)}
        // 兩個圓鈕都在最右端時，讓最小值那顆在上面才拉得回來
        className={`${INPUT_CLASS} ${min > limit / 2 ? 'z-10' : ''}`}
      />
      <input
        type="range"
        aria-label={zhTW.history.filterSheet.maxDistance}
        min={0}
        max={limit}
        step={0.1}
        value={max}
        onChange={(event) => onChange(min, Math.max(Number(event.target.value), min))}
        className={INPUT_CLASS}
      />
    </div>
  );
}
