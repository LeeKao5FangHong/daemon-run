import { useEffect, useRef } from 'react';

type LoadMoreTriggerProps = {
  onVisible: () => void;
  // 離開畫面時通知（沒有更多資料時，用來讓下次回到底部再回彈一次）
  onHidden?: () => void;
};

// 列表底部的觀察點，進入畫面時載入下一批（FR-HIST-02）
export function LoadMoreTrigger({ onVisible, onHidden }: LoadMoreTriggerProps) {
  const ref = useRef<HTMLDivElement>(null);
  // 回呼每次繪製都會換，用 ref 讓觀察點只建立一次
  const callbacks = useRef({ onVisible, onHidden });
  useEffect(() => {
    callbacks.current = { onVisible, onHidden };
  });

  useEffect(() => {
    const target = ref.current;
    if (!target) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) callbacks.current.onVisible();
      else callbacks.current.onHidden?.();
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  return <div ref={ref} aria-hidden="true" className="h-px" />;
}
