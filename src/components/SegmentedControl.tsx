import { useId } from 'react';

type SegmentedControlProps<T extends string> = {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  // 較矮的版本（高 40）
  isCompact?: boolean;
  // 更窄的版本：選項高度 = 一行字高，上下各留 4px
  isSlim?: boolean;
  className?: string;
  // 底塊與選中文字的顏色
  activeClass?: string;
  activeTextClass?: string;
  // 未選中的底色；放在卡片裡時可改成和卡片內小卡同色
  trackClass?: string;
  // 停用整組（例如儲存中）
  disabled?: boolean;
};

// 分段膠囊的單選切換，外觀依 Penpot「15_Records_Overview」
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  isCompact = false,
  isSlim = false,
  className = '',
  activeClass = 'bg-primary',
  activeTextClass = 'text-surface',
  trackClass = 'bg-surface night:bg-surface-hover',
  disabled = false,
}: SegmentedControlProps<T>) {
  const name = useId();

  return (
    <fieldset
      disabled={disabled}
      className={`relative flex rounded-full p-1 shadow-chip disabled:opacity-60 ${trackClass} ${className}`}
    >
      <legend className="sr-only">{label}</legend>
      {/* 底塊在選項間滑動；系統開啟「減少動態」時直接切換 */}
      <span
        aria-hidden="true"
        style={{
          width: `calc((100% - 0.5rem) / ${options.length})`,
          transform: `translateX(${options.findIndex((option) => option.value === value) * 100}%)`,
        }}
        className={`absolute inset-y-1 left-1 rounded-full transition duration-300 ease-out motion-reduce:transition-none ${activeClass}`}
      />
      {options.map((option) => (
        <label
          key={option.value}
          className={`relative flex ${isSlim ? 'h-[calc(1lh+8px)]' : isCompact ? 'h-8' : 'h-11'} flex-1 cursor-pointer items-center justify-center rounded-full text-body font-bold whitespace-nowrap transition-colors duration-300 has-focus-visible:outline-3 has-focus-visible:outline-primary motion-reduce:transition-none ${option.value === value ? activeTextClass : ''}`}
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
            className="sr-only"
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}
