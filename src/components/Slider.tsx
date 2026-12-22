import { useId } from 'react';

type SliderProps = {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
};

// 可拖動的滑桿：標題在左，目前的數值在右，軌道已選的部分填色
export function Slider({ label, value, onChange, min = 0, max = 100, step = 1 }: SliderProps) {
  const id = useId();
  const percent = ((value - min) / (max - min)) * 100;

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-body">
          {label}
        </label>
        <output htmlFor={id} className="text-small font-bold text-muted tabular-nums">
          {value}
        </output>
      </div>
      <div className="relative h-7">
        {/* 軌道由這裡畫，輸入框只負責圓鈕與操作；兩端各縮 0.75rem 對齊圓鈕中心 */}
        <span aria-hidden="true" className="absolute inset-x-3 top-3 h-1.5 rounded-full bg-line">
          <span
            className="absolute inset-y-0 left-0 rounded-full bg-green"
            style={{ width: `${percent}%` }}
          />
        </span>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          className="range-thumb absolute inset-0 w-full cursor-pointer appearance-none bg-transparent"
        />
      </div>
    </div>
  );
}
