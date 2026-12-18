import type { CSSProperties } from 'react';

import { DiamondIcon } from '@/components/icons/DiamondIcon';
import { zhTW } from '@/locales/zh-TW';

const copy = zhTW.badge.earnedOverlay;

// 字樣周圍的閃光：位置以字樣為基準的百分比
const SPARKLES = [
  { top: '-70%', left: '4%', size: 30, delay: 0 },
  { top: '-95%', left: '58%', size: 18, delay: 0.5 },
  { top: '-45%', left: '96%', size: 26, delay: 0.25 },
  { top: '40%', left: '-9%', size: 18, delay: 0.7 },
  { top: '55%', left: '103%', size: 16, delay: 0.9 },
  { top: '125%', left: '14%', size: 20, delay: 0.35 },
  { top: '150%', left: '48%', size: 28, delay: 0.8 },
  { top: '120%', left: '86%', size: 22, delay: 0.15 },
];

// 徽章動畫前的開場：只有發光的「獲得新徽章！」與周圍的閃光
export function BadgeEarnedIntro({
  isReducedMotion,
  text = copy.intro,
}: {
  isReducedMotion: boolean;
  text?: string;
}) {
  return (
    <dialog
      open
      aria-modal="true"
      aria-label={text}
      className="m-0 h-dvh max-h-none w-full max-w-none border-0 bg-sky-morning p-0 fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
    >
      <div className={`relative ${isReducedMotion ? 'badge-earned-fade' : 'badge-intro-pop'}`}>
        <p className="text-h1 font-bold whitespace-nowrap text-white [text-shadow:0_0_6px_rgb(255_255_255/0.6),0_0_18px_rgb(240_252_135/0.55),0_2px_6px_rgb(10_63_119/0.45)]">
          {text}
        </p>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {SPARKLES.map((sparkle, index) => (
            <span
              key={index}
              className={`absolute ${isReducedMotion ? '' : 'badge-sparkle'}`}
              style={
                {
                  top: sparkle.top,
                  left: sparkle.left,
                  animationDelay: `${sparkle.delay}s`,
                } as CSSProperties
              }
            >
              <DiamondIcon
                className="text-white drop-shadow-[0_0_6px_rgb(255_255_255/0.95)]"
                style={{ width: sparkle.size, height: sparkle.size }}
              />
            </span>
          ))}
        </div>
      </div>
    </dialog>
  );
}
