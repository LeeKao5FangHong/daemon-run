import { useEffect, useRef } from 'react';

import { CloseIcon } from '@/components/icons/CloseIcon';
import { zhTW } from '@/locales/zh-TW';
import { NUDGE_TOAST_MS, type IncomingNudge } from '@/types/api/friends';

import { FriendAvatar } from './FriendAvatar';

const text = zhTW.friend.nudge;

// 往上滑超過這個距離就關閉
const SWIPE_UP_PX = 24;

type NudgeToastProps = {
  nudge: IncomingNudge;
  onDismiss: () => void;
};

// 被好友提醒時從畫面上方滑下的小窗（FR-FRND-20）：高 50px、寬 200px，左側吉祥物頭像、
// 右側文字、右上角 X；可以按 X 關閉、往上滑掉，5 秒後自動收起
export function NudgeToast({ nudge, onDismiss }: NudgeToastProps) {
  const startY = useRef<number | null>(null);

  useEffect(() => {
    const timer = setTimeout(onDismiss, NUDGE_TOAST_MS);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  return (
    <output
      data-testid="nudge-toast"
      onPointerDown={(event) => {
        startY.current = event.clientY;
      }}
      onPointerMove={(event) => {
        if (startY.current !== null && startY.current - event.clientY > SWIPE_UP_PX) {
          startY.current = null;
          onDismiss();
        }
      }}
      onPointerUp={() => {
        startY.current = null;
      }}
      onPointerCancel={() => {
        startY.current = null;
      }}
      style={{ width: 200, height: 50 }}
      className="relative flex touch-none items-center gap-2 overflow-hidden rounded-card border-2 border-primary bg-surface py-1 pr-1 pl-1.5 shadow-chip transition-[translate,opacity] duration-300 ease-out starting:-translate-y-16 starting:opacity-0 motion-reduce:transition-none"
    >
      <FriendAvatar look={nudge.fromLook} className="size-9" />
      <p className="line-clamp-2 min-w-0 flex-1 pr-4 text-caption leading-tight font-bold">
        {text.message(nudge.fromName)}
      </p>
      {/* 圖示小，點擊範圍至少 44px（往外延伸，不撐開小窗） */}
      <button
        type="button"
        aria-label={text.close}
        onClick={onDismiss}
        className="focus-ring absolute top-0 right-0 flex size-11 cursor-pointer items-start justify-end p-1.5"
      >
        <CloseIcon className="size-3.5" />
      </button>
    </output>
  );
}

type NudgeToastStackProps = {
  queue: readonly IncomingNudge[];
  onDismiss: (id: string) => void;
};

// 同時收到多則時依序顯示，一次只出現一個
export function NudgeToastStack({ queue, onDismiss }: NudgeToastStackProps) {
  const current = queue[0];
  if (!current) return null;
  return (
    <div className="pointer-events-none fixed top-[max(0.5rem,env(safe-area-inset-top))] left-1/2 z-50 -translate-x-1/2">
      <div className="pointer-events-auto">
        <NudgeToast key={current.id} nudge={current} onDismiss={() => onDismiss(current.id)} />
      </div>
    </div>
  );
}
