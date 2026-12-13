type BadgeProgressBarProps = {
  current: number;
  target: number;
  // 給輔助科技的完整說明，例如「98 / 100 公里」
  label: string;
};

// 進度條：顏色以外也要有文字說明（NFR-COM-06），超過目標時填滿
export function BadgeProgressBar({ current, target, label }: BadgeProgressBarProps) {
  return (
    <progress
      aria-label={label}
      value={Math.min(Math.max(current, 0), target)}
      max={target}
      className="h-3 w-full appearance-none overflow-hidden rounded-full border-2 border-primary bg-surface [&::-moz-progress-bar]:bg-sky [&::-webkit-progress-bar]:bg-surface [&::-webkit-progress-value]:bg-sky"
    />
  );
}
