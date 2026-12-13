import { useEffect, useState } from 'react';

import { AlertIcon } from '@/components/icons/AlertIcon';
import { ChevronRightIcon } from '@/components/icons/ChevronRightIcon';
import { GpsIcon } from '@/components/icons/GpsIcon';
import { InfoIcon } from '@/components/icons/InfoIcon';
import { zhTW } from '@/locales/zh-TW';

// 收合與展開的動畫
const MOTION = 'transition-all duration-300 ease-out motion-reduce:transition-none';

const AUTO_COLLAPSE_MS = 10_000;

const copy = zhTW.workout;

// narrow 是收合後小標籤的最大寬度，標題長的要放寬
const NOTICES = {
  lost: {
    title: copy.lostTitle,
    text: copy.lostText,
    color: 'bg-yellow',
    Icon: AlertIcon,
    narrow: 'max-w-44',
  },
  active: {
    title: copy.activeTitle,
    text: copy.activeText,
    color: 'bg-lime',
    Icon: GpsIcon,
    narrow: 'max-w-44',
  },
  off: {
    title: copy.timingTitle,
    text: copy.timingText,
    color: 'bg-sky',
    Icon: InfoIcon,
    narrow: 'max-w-56',
  },
};

// GPS 提示（Penpot 39，示意）：訊號中斷、使用中、只計時三種。按一下收起成小標籤，再按一下展開；沒動它的話 10 秒後自己收起
export function GpsNotice({ kind }: { kind: keyof typeof NOTICES }) {
  const { title, text, color, Icon, narrow } = NOTICES[kind];
  const [isOpen, setOpen] = useState(true);
  const [isTouched, setTouched] = useState(false);

  // 使用者自己按過之後就不再自動收
  useEffect(() => {
    if (isTouched) return undefined;
    const timer = setTimeout(() => setOpen(false), AUTO_COLLAPSE_MS);
    return () => clearTimeout(timer);
  }, [isTouched]);

  return (
    <div role="alert" className="mt-4 flex w-full animate-fade-in justify-center">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => {
          setTouched(true);
          setOpen(!isOpen);
        }}
        className={`focus-ring flex min-h-11 w-full cursor-pointer items-center justify-center overflow-hidden border-2 border-primary ${color} text-left text-primary ${MOTION} ${isOpen ? 'max-w-88 gap-2 rounded-2xl px-3 py-2' : `${narrow} gap-2 rounded-[22px] px-4 py-0`}`}
      >
        <Icon className={`shrink-0 ${MOTION} ${isOpen ? 'size-6' : 'size-4'}`} />
        <span className={`min-w-0 ${MOTION} ${isOpen ? 'grow' : 'grow-0'}`}>
          <span
            className={`block font-bold whitespace-nowrap ${MOTION} ${isOpen ? 'text-button' : 'text-caption'}`}
          >
            {title}
          </span>
          {/* 說明保留在畫面上，用格線高寬縮到 0，收合時才有動畫 */}
          <span
            aria-hidden={!isOpen}
            className={`grid ${MOTION} ${isOpen ? 'grid-cols-[1fr] grid-rows-[1fr] opacity-100' : 'invisible grid-cols-[0fr] grid-rows-[0fr] opacity-0'}`}
          >
            {/* 展開時放不下就換行，收合時維持單行讓動畫不跳 */}
            <span
              className={`min-h-0 min-w-0 overflow-hidden text-caption ${isOpen ? 'text-pretty' : 'whitespace-nowrap'}`}
            >
              {text}
            </span>
          </span>
        </span>
        <ChevronRightIcon
          className={`shrink-0 ${MOTION} ${isOpen ? 'size-5 -rotate-90' : 'size-4 rotate-90'}`}
        />
      </button>
    </div>
  );
}
