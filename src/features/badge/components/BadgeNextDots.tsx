// 三個點的出現間隔（秒），由左到右
const DELAYS = [0, 0.15, 0.3];

// 表示還有下一個獲得徽章動畫；減少動態時只顯示靜止的點
export function BadgeNextDots() {
  return (
    <span
      aria-hidden="true"
      data-testid="badge-next-dots"
      className="pointer-events-none absolute bottom-10 left-1/2 flex -translate-x-1/2 gap-3"
    >
      {DELAYS.map((delay) => (
        <span
          key={delay}
          className="badge-next-dot size-2.5 rounded-full bg-surface shadow-chip motion-reduce:animate-none"
          style={{ animationDelay: `${delay}s` }}
        />
      ))}
    </span>
  );
}
