import { useEffect, useRef, useState, type CSSProperties } from 'react';

import mountainDay from '@/assets/scenery/mountain-morning.svg';
import mountainNight from '@/assets/scenery/mountain-night.svg';
import { useMediaQuery } from '@/hooks/useMediaQuery';

// 山頭露出的高度固定為手機寬（390 px）時的 58.5 px；視窗變寬時山放大，但最高的位置不變
// 雲：白色 30%，線寬 60 px（以山圖寬 2804 為基準，縮到 390 寬約 8 px，實際加粗為兩倍）
const CLOUD_HEIGHT_PX = 16;
// 雲最不透明時的透明度，動畫（index.css 的 cloud-drift）透過 --cloud-opacity 取用
const CLOUD_OPACITY = 0.3;
// 雲的高度位置（距離漸層頂端的比例）。一條軌道同時只放一朵，雲才不會疊在一起
const LANES = [0.06, 0.22, 0.38, 0.54, 0.7];
const SPAWN_MIN_MS = 800;
const SPAWN_MAX_MS = 2500;

type Cloud = {
  id: number;
  // 距離漸層頂端的比例（0–1，只出現在山以上的天空）
  top: number;
  width: number;
  durationMs: number;
  // 在山的前面或後面
  isFront: boolean;
};

const between = (min: number, max: number) => min + Math.random() * (max - min);

// 手機版頁首漸層裡的山與雲：雲隨機出現，緩慢由左飄到右後消失
export function HeaderScenery() {
  // 深色模式（系統設定）的山換成夜晚版
  const mountain = useMediaQuery('(prefers-color-scheme: dark)') ? mountainNight : mountainDay;
  const [clouds, setClouds] = useState<Cloud[]>([]);
  const nextId = useRef(0);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const spawn = () => {
      setClouds((current) => {
        const free = LANES.filter((lane) => current.every((item) => item.top !== lane));
        if (free.length === 0) return current;
        const cloud: Cloud = {
          id: nextId.current++,
          top: free[Math.floor(Math.random() * free.length)],
          width: between(36, 220),
          durationMs: between(18000, 34000),
          isFront: Math.random() < 0.5,
        };
        return [...current, cloud];
      });
      timer = setTimeout(spawn, between(SPAWN_MIN_MS, SPAWN_MAX_MS));
    };
    timer = setTimeout(spawn, between(300, 1500));
    return () => clearTimeout(timer);
  }, []);

  const renderCloud = (cloud: Cloud) => (
    <span
      key={cloud.id}
      data-testid="cloud"
      onAnimationEnd={() => setClouds((current) => current.filter((item) => item.id !== cloud.id))}
      style={
        {
          top: `${cloud.top * 100}%`,
          width: cloud.width,
          height: CLOUD_HEIGHT_PX,
          animationDuration: `${cloud.durationMs}ms`,
          '--cloud-opacity': CLOUD_OPACITY,
        } as CSSProperties
      }
      className="absolute left-0 animate-cloud-drift rounded-full bg-white opacity-0 motion-reduce:hidden"
    />
  );

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {clouds.filter((cloud) => !cloud.isFront).map(renderCloud)}
      <img
        src={mountain}
        alt=""
        data-testid="mountain"
        className="absolute bottom-0 left-1/2 w-[150%] max-w-none -translate-x-1/2 translate-y-[calc(100%-var(--peak-height,58.5px))]"
      />
      {clouds.filter((cloud) => cloud.isFront).map(renderCloud)}
    </div>
  );
}
