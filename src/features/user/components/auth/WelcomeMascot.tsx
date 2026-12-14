import { useEffect, useRef } from 'react';

import mascot from '@/assets/mascot/mascot-avatar.svg?raw';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useMotionOff } from '@/lib/motion';

// 素材檔裡兩顆瞳孔原本的圓心，和它們所在眼白的圓心（素材檔不改）
const PUPILS = [
  { eye: [130.5, 121.5], base: [131.5, 130.5] },
  { eye: [196.5, 121.5], base: [196, 129.5] },
] as const;
const PUPIL_SELECTOR = 'circle[r="12.5"]';
// 瞳孔離眼白中心最遠的距離（SVG 單位），以及游標離多遠時移到最邊
const MAX_OFFSET = 7.5;
const FULL_DISTANCE_PX = 200;

// 歡迎頁的吉祥物：電腦版瞳孔看向滑鼠游標；動畫關掉時不跟
export function WelcomeMascot({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const isDesktop = useMediaQuery('(min-width: 1024px) and (pointer: fine)');
  const isMotionOff = useMotionOff();
  const isFollowing = isDesktop && !isMotionOff;

  useEffect(() => {
    const element = ref.current;
    if (!isFollowing || !element) return;
    const pupils = () => element.querySelectorAll<SVGElement>(PUPIL_SELECTOR);

    const move = (event: PointerEvent) => {
      const { left, top, width, height } = element.getBoundingClientRect();
      // 眼睛在角色中間偏上
      const dx = event.clientX - (left + width / 2);
      const dy = event.clientY - (top + height * 0.4);
      const distance = Math.hypot(dx, dy);
      const length = Math.min(distance / FULL_DISTANCE_PX, 1) * MAX_OFFSET;
      const scale = distance ? length / distance : 0;
      pupils().forEach((pupil, index) => {
        const { eye, base } = PUPILS[index];
        const x = eye[0] - base[0] + dx * scale;
        const y = eye[1] - base[1] + dy * scale;
        pupil.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      });
    };

    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      pupils().forEach((pupil) => {
        pupil.style.translate = '';
      });
    };
  }, [isFollowing]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-testid="welcome-mascot"
      className={`[&>svg]:h-auto [&>svg]:w-full ${className}`}
      // 內容是專案裡的素材檔，沒有外部輸入
      dangerouslySetInnerHTML={{ __html: mascot }}
    />
  );
}
