import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

// 詳情頁展示區的寬度與高度（內容寬度 588 px、場景高 288 px）；預覽先用這個尺寸畫，再等比縮小，
// 人物、地板與詳情頁裡完全同樣的比例
const NATURAL_WIDTH = 588;
const NATURAL_HEIGHT = 288;
// 預覽的縮小比例；容器比縮小後還窄時再往下縮，永遠不放大
const PREVIEW_SCALE = 0.7;
// 詳情頁展示區的外框線粗細
const BORDER_PX = 2;

export function ScaledPreview({ children }: { children: ReactNode }) {
  const outerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(PREVIEW_SCALE);

  useEffect(() => {
    const outer = outerRef.current;
    if (!outer || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry?.contentRect.width ?? NATURAL_WIDTH;
      setScale(Math.min(PREVIEW_SCALE, width / NATURAL_WIDTH));
    });
    observer.observe(outer);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={outerRef} className="w-full">
      <div
        className="mx-auto overflow-hidden"
        style={{ width: NATURAL_WIDTH * scale, height: NATURAL_HEIGHT * scale }}
      >
        {/* 外框線不跟著縮：先放大成 2 / 縮放比例 px，縮小後剛好還是 2 px，和詳情頁一樣粗 */}
        <div
          className="[&_[data-testid=character-stage]]:border-[length:var(--stage-border)]"
          style={
            {
              width: NATURAL_WIDTH,
              transform: `scale(${scale})`,
              transformOrigin: '0 0',
              '--stage-border': `${BORDER_PX / scale}px`,
            } as CSSProperties
          }
        >
          {children}
        </div>
      </div>
    </div>
  );
}
