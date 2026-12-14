import type { CSSProperties } from 'react';

import { DiamondIcon } from '@/components/icons/DiamondIcon';
import { RibbonIcon } from '@/components/icons/RibbonIcon';

const COLORS = ['text-yellow', 'text-lime', 'text-white', 'text-[#ed97af]', 'text-sky'];

// 固定的偽亂數，每次畫面一樣（不用 Math.random，避免重繪時位置亂跳）
function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 9301 + 49297) % 233280;
    return value / 233280;
  };
}

type Piece = {
  isRibbon: boolean;
  color: string;
  left: number;
  size: number;
  delay: number;
  duration: number;
  drift: number;
  spin: number;
};

const PIECES: Piece[] = (() => {
  const next = seeded(7);
  return Array.from({ length: 28 }, (_, index) => ({
    isRibbon: index % 2 === 0,
    color: COLORS[index % COLORS.length],
    left: Math.round(next() * 100),
    size: 16 + Math.round(next() * 16),
    // 徽章快停穩時才開始落
    delay: 0.7 + next() * 1.2,
    duration: 2.6 + next() * 1.8,
    drift: Math.round((next() - 0.5) * 120),
    spin: Math.round((next() > 0.5 ? 1 : -1) * (360 + next() * 540)),
  }));
})();

// 徽章周圍閃爍的菱形：位置以徽章為基準的百分比
const SPARKLES = [
  { top: '-6%', left: '6%', size: 28, delay: 1.0 },
  { top: '8%', left: '92%', size: 20, delay: 1.2 },
  { top: '46%', left: '-8%', size: 18, delay: 1.35 },
  { top: '78%', left: '96%', size: 26, delay: 1.1 },
  { top: '96%', left: '12%', size: 20, delay: 1.45 },
  { top: '-10%', left: '70%', size: 16, delay: 1.3 },
];

// 全畫面落下的彩帶與菱形（裝飾，不給輔助科技讀）。isOnce 只落一輪
export function ConfettiRain({ isOnce = false }: { isOnce?: boolean }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {PIECES.map((piece, index) => {
        const Shape = piece.isRibbon ? RibbonIcon : DiamondIcon;
        return (
          <span
            key={index}
            className="badge-confetti absolute top-0"
            style={
              {
                left: `${piece.left}%`,
                animationDelay: `${piece.delay}s`,
                animationDuration: `${piece.duration}s`,
                animationIterationCount: isOnce ? 1 : undefined,
                '--drift': `${piece.drift}px`,
                '--spin': `${piece.spin}deg`,
              } as CSSProperties
            }
          >
            <Shape className={`${piece.color}`} style={{ width: piece.size, height: piece.size }} />
          </span>
        );
      })}
    </div>
  );
}

// 徽章周圍閃爍的菱形，要放在徽章外層（relative）裡面
export function BadgeSparkles() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {SPARKLES.map((sparkle, index) => (
        <span
          key={index}
          className="badge-sparkle absolute"
          style={{ top: sparkle.top, left: sparkle.left, animationDelay: `${sparkle.delay}s` }}
        >
          <DiamondIcon
            className="text-white drop-shadow-[0_0_4px_rgb(255_255_255/0.9)]"
            style={{ width: sparkle.size, height: sparkle.size }}
          />
        </span>
      ))}
    </div>
  );
}
