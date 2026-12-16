import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

import { prefersStillness } from '@/lib/motion';
import { ChevronDownIcon } from '@/components/icons/ChevronDownIcon';

type CollapsibleCardProps = {
  title: string;
  // 展開時才出現在標題列箭頭左邊的按鈕
  action?: ReactNode;
  // 第一次展開前不掛載內容（內容要另外讀資料時用）
  isLazy?: boolean;
  // 一開始就展開，並捲到這張卡片
  defaultOpen?: boolean;
  children: ReactNode;
};

// 展開、收合動畫的長度，要和下面的 duration-300 一致
const DURATION_MS = 300;

// 點標題列展開、收合的卡片；收合後內容留著，輸入到一半的值不會不見
export function CollapsibleCard({
  title,
  action,
  isLazy = false,
  defaultOpen = false,
  children,
}: CollapsibleCardProps) {
  const contentId = useId();
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [hasOpened, setHasOpened] = useState(defaultOpen);
  // 展開動畫跑完才解除裁切，下拉選單才能超出卡片
  const [isSettled, setIsSettled] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => setIsSettled(true), DURATION_MS);
    return () => clearTimeout(timer);
  }, [isOpen]);

  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const card = cardRef.current;
    if (!defaultOpen || !card || typeof ResizeObserver === 'undefined') return;
    // 展開動畫和內容載入都會改變高度，期間持續捲到卡片頂端；使用者一動手就停
    const observer = new ResizeObserver(() =>
      card.scrollIntoView({ block: 'start', behavior: prefersStillness() ? 'auto' : 'smooth' }),
    );
    const stop = () => observer.disconnect();
    const events = ['pointerdown', 'wheel', 'touchstart', 'keydown'] as const;
    observer.observe(card);
    events.forEach((name) => window.addEventListener(name, stop, { passive: true }));
    const timer = setTimeout(stop, 2000);
    return () => {
      stop();
      clearTimeout(timer);
      events.forEach((name) => window.removeEventListener(name, stop));
    };
  }, [defaultOpen]);

  const toggle = () => {
    setIsOpen(!isOpen);
    setIsSettled(false);
    setHasOpened(true);
  };

  return (
    <div
      ref={cardRef}
      className="relative w-full scroll-mt-1 rounded-card border-2 border-primary bg-surface shadow-card night:bg-surface-hover"
    >
      <h2 className="text-body font-bold">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={contentId}
          onClick={toggle}
          className="focus-ring flex w-full cursor-pointer items-center justify-between gap-3 rounded-card p-4 text-left"
        >
          {title}
          <ChevronDownIcon
            className={`size-6 transition-transform duration-300 motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`}
          />
        </button>
      </h2>
      {isOpen && action && <div className="absolute top-1.5 right-12">{action}</div>}
      {/* 高度從 0 長到內容高度；收合後 invisible，鍵盤和螢幕閱讀器都碰不到 */}
      <div
        id={contentId}
        className={`grid transition-[grid-template-rows,visibility] duration-300 motion-reduce:transition-none ${isOpen ? 'visible grid-rows-[1fr]' : 'invisible grid-rows-[0fr]'}`}
      >
        <div className={`min-h-0 ${isSettled ? '' : 'overflow-hidden'}`}>
          {/* 內容帶一點回彈地跳出來。展開後不留 transform，裡面 fixed 的提示才不會跑位 */}
          <div
            className={`origin-top px-4 pb-4 transition-[opacity,translate,scale] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none ${isOpen ? '' : '-translate-y-4 scale-95 opacity-0'}`}
          >
            {(!isLazy || hasOpened) && children}
          </div>
        </div>
      </div>
    </div>
  );
}
