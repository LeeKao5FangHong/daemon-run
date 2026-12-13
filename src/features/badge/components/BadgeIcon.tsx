import type { CSSProperties } from 'react';

import unknownIcon from '@/assets/badges/badge-unknown.svg';

// 未取得的徽章：同一張圖加上黑白遮罩，狀態另外寫在無障礙名稱裡，不只靠圖示（NFR-COM-06）
const LOCKED_CLASS = 'grayscale contrast-125';

// 找不到圖示時換成 unknown 徽章，只換一次避免無限重試
function fallbackToUnknown(event: { currentTarget: HTMLImageElement }) {
  if (event.currentTarget.src.endsWith(unknownIcon)) return;
  event.currentTarget.src = unknownIcon;
}

// 閃光一律從時間軸起點算：剛取得的徽章也和原本已取得的同一拍，不會因為開始時間不同而錯開
function syncShine(event: { currentTarget: HTMLElement }) {
  const animations = event.currentTarget.getAnimations?.({ subtree: true }) ?? [];
  for (const animation of animations) {
    if ((animation as CSSAnimation).animationName === 'badge-shine') animation.startTime = 0;
  }
}

type BadgeIconProps = {
  src: string;
  isEarned: boolean;
  // 圖示的大小與排版，例如 w-full 或 size-20
  className: string;
  isLazy?: boolean;
};

// 已取得的徽章有閃光效果（CSS，見 styles/index.css 的 badge-shine）
export function BadgeIcon({ src, isEarned, className, isLazy = false }: BadgeIconProps) {
  return (
    <span
      onAnimationStart={isEarned ? syncShine : undefined}
      className={`shrink-0 ${className} ${isEarned ? 'badge-shine' : ''}`}
      style={isEarned ? ({ '--badge-icon': `url("${src}")` } as CSSProperties) : undefined}
    >
      <img
        src={src}
        alt=""
        loading={isLazy ? 'lazy' : undefined}
        decoding="async"
        onError={fallbackToUnknown}
        className={`aspect-[600/550] size-full object-contain ${isEarned ? '' : LOCKED_CLASS}`}
      />
    </span>
  );
}
