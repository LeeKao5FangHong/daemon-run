import { useState, type CSSProperties } from 'react';

import { zhTW } from '@/locales/zh-TW';

type BadgeNewMarkProps = {
  // 減少動態時只淡入，不放大縮小
  isReducedMotion?: boolean;
  // 大小跟著徽章
  className?: string;
  style?: CSSProperties;
  // alert：紅底白色「!」的圓形（首頁的徽章按鈕用）
  variant?: 'new' | 'alert';
};

// 放大縮小一圈的時間（和 index.css 的 badge-new-pulse 一致）
const PULSE_MS = 1400;

// 「NEW」刺刺的星爆圖：放在徽章右上第一個尖角，徽章停穩後彈出，之後定時放大縮小
export function BadgeNewMark({
  isReducedMotion = false,
  className = 'size-16',
  style,
  variant = 'new',
}: BadgeNewMarkProps) {
  // 「!」：每個提示的放大縮小用同一個時鐘對拍（不管什麼時候出現），畫面上多個「!」會一起跳
  const [pulseStyle] = useState<CSSProperties | undefined>(() =>
    variant === 'alert' ? { animationDelay: `-${Date.now() % PULSE_MS}ms` } : undefined,
  );
  return (
    <span
      aria-hidden="true"
      style={style}
      className={`pointer-events-none absolute top-[6%] left-[75%] z-10 ${className} -translate-x-1/2 -translate-y-1/2 ${isReducedMotion ? 'badge-earned-fade' : 'badge-new-pop'}`}
    >
      <span
        style={isReducedMotion ? undefined : pulseStyle}
        className={`block size-full ${variant === 'new' ? 'rotate-12' : ''} ${isReducedMotion ? '' : 'badge-new-pulse'}`}
      >
        {variant === 'alert' ? (
          <svg viewBox="0 0 100 100" className="size-full drop-shadow-[0_2px_3px_rgb(0_0_0/0.3)]">
            <circle cx="50" cy="50" r="44" fill="#ff7a7a" stroke="white" strokeWidth="6" />
            <path d="M50 26v30" fill="none" stroke="white" strokeWidth="13" strokeLinecap="round" />
            <circle cx="50" cy="75" r="7.5" fill="white" />
          </svg>
        ) : (
          <svg viewBox="0 0 100 100" className="size-full drop-shadow-[0_2px_3px_rgb(0_0_0/0.3)]">
            <polygon
              points="50.0,2.0 58.2,13.9 70.8,6.8 73.1,21.1 87.5,20.1 83.3,33.9 96.8,39.3 87.0,50.0 96.8,60.7 83.3,66.1 87.5,79.9 73.1,78.9 70.8,93.2 58.2,86.1 50.0,98.0 41.8,86.1 29.2,93.2 26.9,78.9 12.5,79.9 16.7,66.1 3.2,60.7 13.0,50.0 3.2,39.3 16.7,33.9 12.5,20.1 26.9,21.1 29.2,6.8 41.8,13.9"
              fill="#ff5a7a"
              stroke="white"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <text
              x="50"
              y="50"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="26"
              fontWeight="900"
              fill="white"
              stroke="#c2264a"
              strokeWidth="0.8"
              letterSpacing="1"
            >
              {zhTW.badge.earnedOverlay.newMark}
            </text>
          </svg>
        )}
      </span>
    </span>
  );
}
