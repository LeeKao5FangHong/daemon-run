import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { CloseIcon } from '@/components/icons/CloseIcon';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { prefersStillness } from '@/lib/motion';
import { zhTW } from '@/locales/zh-TW';
import type { IncomingNudge } from '@/types/api/friends';

import { FriendAvatar } from './FriendAvatar';

const text = zhTW.friend.nudge;

// 往上滑超過這個距離就關閉
const SWIPE_UP_PX = 24;
// 顯示這麼久沒人操作就自動收起
const NUDGE_TOAST_MS = 5000;
// 往上滑關閉時，小窗往上滑出畫面的動畫時間（和 duration-300 一致）
const LEAVE_MS = 300;

// 手機版：「名稱（備註）催你去運動！」是同一串文字，合計最多三行。
// 「催你去運動！」永遠完整；放不下時只縮名稱，從第一個字開始顯示，結尾用「…」，
// 有備註時右括號留在「…」後面（例如「ypp（詩詩詩…）催你去運動！」）。
// CSS 的截字只能切在整串文字的結尾（會切掉句子），所以用量到的高度找出放得下的最多字數。
// 名稱與備註的文字由這裡直接寫進畫面（不交給 React 的子節點），才能一邊量一邊調整
function NudgeText({
  name,
  remark,
  mobileSuffix,
  desktopSuffix,
}: {
  name: string;
  remark: string | null;
  mobileSuffix: string;
  desktopSuffix: string;
}) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const nameRef = useRef<HTMLSpanElement>(null);
  const remarkRef = useRef<HTMLSpanElement>(null);
  const suffixRef = useRef<HTMLSpanElement>(null);
  const isMobile = !useMediaQuery('(min-width: 1024px)');

  useLayoutEffect(() => {
    const root = rootRef.current;
    const nameElement = nameRef.current;
    const remarkElement = remarkRef.current;
    const suffixElement = suffixRef.current;
    if (!root || !nameElement || !remarkElement || !suffixElement) return;
    // 重新排版前先還原句子的對齊
    suffixElement.removeAttribute('style');
    const nameChars = [...name];
    const remarkChars = remark ? [...remark] : [];
    const total = nameChars.length + remarkChars.length;
    // 顯示名稱與備註合計前 visible 個字，其餘用「…」取代
    const render = (visible: number) => {
      if (visible >= total) {
        nameElement.textContent = name;
        remarkElement.textContent = remark ? `（${remark}）` : '';
      } else if (visible <= nameChars.length) {
        nameElement.textContent = `${nameChars.slice(0, visible).join('')}…`;
        remarkElement.textContent = '';
      } else {
        nameElement.textContent = name;
        remarkElement.textContent = `（${remarkChars.slice(0, visible - nameChars.length).join('')}…）`;
      }
    };
    render(total);
    if (!isMobile) return;
    // 一行的實際高度（含句子那一行）：先只留「…」量一次，再乘三當上限，不靠字級與行高的算式
    render(0);
    const lineHeight = root.scrollHeight;
    render(total);
    const isFit = () => root.scrollHeight <= lineHeight * 3 + 1;
    // 找放得下的最多字數（字數越多越高，二分搜尋）
    const fitText = () => {
      let low = 0;
      let high = total - 1;
      while (low < high) {
        const middle = Math.ceil((low + high) / 2);
        render(middle);
        if (isFit()) low = middle;
        else high = middle - 1;
      }
      render(low);
    };
    // 句子獨自在最後一行（那一行沒有名稱的字了）時，那一行置中。
    // 判斷用「句子比名稱最後一個字低」：文字框比行距高，用底邊比會誤判
    const centerSuffixIfAlone = () => {
      const lastRect = [
        ...(remarkElement?.textContent ? remarkElement : nameElement).getClientRects(),
      ].pop();
      const suffixRect = suffixElement.getBoundingClientRect();
      if (!lastRect || !suffixRect || suffixRect.height === 0) return;
      if (suffixRect.top - lastRect.top > 4) {
        suffixElement.style.display = 'block';
        suffixElement.style.marginLeft = '0';
        suffixElement.style.textAlign = 'center';
      }
    };
    if (!isFit()) fitText();
    centerSuffixIfAlone();
  }, [name, remark, isMobile]);

  return (
    <span ref={rootRef} className="wrap-anywhere max-lg:block max-lg:max-w-full max-lg:text-left">
      <span ref={nameRef} />
      <span ref={remarkRef} className="text-sky-top" />
      <span ref={suffixRef} className="max-lg:ml-4 max-lg:whitespace-nowrap lg:hidden">
        {mobileSuffix}
      </span>
      <span className="max-lg:hidden">{desktopSuffix}</span>
    </span>
  );
}

type NudgeToastProps = {
  nudge: IncomingNudge;
  onDismiss: () => void;
};

// 手機版寬度和首頁「今日運動目標」卡片一樣：首頁左右各留 24px（px-6），內容最寬 30rem（max-w-120）
// 被好友提醒時從畫面上方滑下的小窗（FR-FRND-20）：高 50px、寬 200px，左側吉祥物頭像、
// 右側文字、右上角 X；可以按 X 關閉、往上滑掉，5 秒後自動收起
export function NudgeToast({ nudge, onDismiss }: NudgeToastProps) {
  const startY = useRef<number | null>(null);
  const [isLeaving, setLeaving] = useState(false);
  const leaveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(leaveTimer.current), []);

  // 5 秒後自動收起；父層每次重畫都會給新的 onDismiss，用 ref 取最新的，計時才不會被重設
  const latestDismiss = useRef(onDismiss);
  useEffect(() => {
    latestDismiss.current = onDismiss;
  });
  useEffect(() => {
    const timer = setTimeout(() => latestDismiss.current(), NUDGE_TOAST_MS);
    return () => clearTimeout(timer);
  }, []);

  // 往上滑關閉：先往上滑出畫面並淡出，動畫結束才真的移除；系統或設定要求減少動態時直接關閉
  const leave = () => {
    if (isLeaving) return;
    if (prefersStillness()) {
      onDismiss();
      return;
    }
    setLeaving(true);
    leaveTimer.current = setTimeout(onDismiss, LEAVE_MS);
  };

  return (
    <output
      data-testid="nudge-toast"
      onPointerDown={(event) => {
        startY.current = event.clientY;
      }}
      onPointerMove={(event) => {
        if (startY.current !== null && startY.current - event.clientY > SWIPE_UP_PX) {
          startY.current = null;
          leave();
        }
      }}
      onPointerUp={() => {
        startY.current = null;
      }}
      onPointerCancel={() => {
        startY.current = null;
      }}
      className={`relative flex h-[50px] w-[200px] touch-none items-center gap-2 overflow-hidden rounded-card border-2 border-primary bg-surface py-1 pr-1 pl-1.5 shadow-chip transition-[translate,opacity] duration-300 ease-out starting:-translate-y-16 starting:opacity-0 motion-reduce:transition-none max-lg:h-24 max-lg:py-2 max-lg:w-[min(calc(100vw-3rem),30rem)] max-lg:gap-4 max-lg:rounded-[999px] max-lg:px-5 ${isLeaving ? '-translate-y-24 opacity-0' : ''}`}
    >
      <FriendAvatar look={nudge.fromLook} className="size-9 shrink-0 max-lg:size-14" />
      {/* 手機版：頭像靠左、X 靠右，「名稱（備註）催你去運動！」是同一串文字，合計最多三行；名稱太長時從第一個字開始顯示、用 … 取代，「催你去運動！」永遠完整，
          高度固定為三行文字的高度，頭像、文字、X 都在同一條水平中線上；電腦版維持一句「好友名提醒你去運動！」，X 在右上角 */}
      {/* 手機版高度以三行為準（96px），不隨文字行數變動；文字在中間垂直置中 */}
      <p className="min-w-0 text-caption leading-tight font-bold max-lg:flex max-lg:flex-1 max-lg:items-center max-lg:justify-center max-lg:text-[20px] lg:line-clamp-2 lg:flex-1 lg:pr-4">
        <NudgeText
          name={nudge.fromName}
          remark={nudge.fromRemark}
          mobileSuffix={text.toastSuffix}
          desktopSuffix={text.messageSuffix}
        />
      </p>
      {/* 手機版：和視窗關閉鈕一樣的圓形邊框按鈕（44px）；電腦版圖示小，點擊範圍 44px 往外延伸，不撐開小窗 */}
      <button
        type="button"
        aria-label={text.close}
        onClick={onDismiss}
        className="focus-ring flex size-11 shrink-0 cursor-pointer items-center justify-center max-lg:rounded-full max-lg:border-2 max-lg:border-primary max-lg:bg-surface lg:absolute lg:top-0 lg:right-0 lg:items-start lg:justify-end lg:p-1.5"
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
