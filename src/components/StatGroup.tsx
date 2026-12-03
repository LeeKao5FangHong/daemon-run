import { useLayoutEffect, useRef, useState, type ComponentProps } from 'react';

import { MAX_STATS_PER_CARD, packStats } from './packStats';
import { StatValue } from './StatValue';

type Stat = ComponentProps<typeof StatValue>;

type StatGroupProps = {
  // 至少一項；超過三項或寬度塞不下時分成多張卡
  stats: readonly [Stat, ...Stat[]];
};

// 卡片左右描邊合計
const CARD_BORDER_PX = 4;

export function StatGroup({ stats }: StatGroupProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [sizes, setSizes] = useState<number[]>([]);
  const content = JSON.stringify(stats);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const measure = () => {
      const available = root.clientWidth - CARD_BORDER_PX;
      // 尚未排版（例如隱藏中）時量不到寬度，維持原本分法
      if (available <= 0) return;

      const widths = [...root.querySelectorAll<HTMLElement>('[data-stat]')].map((item) => {
        const texts = [...(item.firstElementChild?.children ?? [])] as HTMLElement[];
        const style = getComputedStyle(item);
        const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
        return Math.max(0, ...texts.map((text) => text.offsetWidth)) + padding;
      });
      const next = packStats(widths, available);
      setSizes((previous) => (previous.join() === next.join() ? previous : next));
    };

    measure();
    // 字體載入完成後文字寬度會改變
    void document.fonts?.ready.then(measure);
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, [content]);

  // 還沒量到寬度，或項目數改變時，先每三項一張卡
  const isMeasured = sizes.reduce((sum, size) => sum + size, 0) === stats.length;
  const cardSizes = isMeasured
    ? sizes
    : packStats(
        stats.map(() => 0),
        MAX_STATS_PER_CARD,
      );
  const cards = cardSizes.map((size, cardIndex) => {
    const start = cardSizes.slice(0, cardIndex).reduce((sum, count) => sum + count, 0);
    return stats.slice(start, start + size);
  });

  return (
    <div ref={rootRef} className="flex w-full max-w-85.5 flex-col gap-3">
      {cards.map((card, cardIndex) => (
        <div
          key={cardIndex}
          data-stat-card
          // 只有一項時卡片寬度跟著內容（左右各 8 px），任何情況都不超過規範寬度
          className={`flex min-h-20 max-w-full items-center rounded-md border-2 border-primary bg-surface py-2 text-primary shadow-card ${card.length === 1 ? 'w-fit' : ''}`}
        >
          {card.map((stat, index) => (
            <div
              key={stat.label}
              data-stat
              // 欄寬依內容分配，分隔線才不會壓到數字；分隔線對齊數值那一行
              className={`relative flex min-w-0 flex-auto px-2 ${index > 0 ? 'before:absolute before:bottom-0.75 before:left-0 before:h-7 before:w-0.5 before:bg-primary/30 phone:before:bottom-1' : ''}`}
            >
              <StatValue {...stat} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
