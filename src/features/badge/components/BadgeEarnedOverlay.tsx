import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';

import { muteBgm } from '@/lib/bgmPlayer';
import { useMotionOff } from '@/lib/motion';
import { CloseIcon } from '@/components/icons/CloseIcon';
import { SkipToLastIcon } from '@/components/icons/SkipToLastIcon';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useSfx } from '@/hooks/useSfx';
import { zhTW } from '@/locales/zh-TW';

import type { Badge } from '../types';
import { BadgeSparkles, ConfettiRain } from './BadgeConfetti';
import { BadgeEarnedIntro } from './BadgeEarnedIntro';
import { BadgeIcon } from './BadgeIcon';
import { BadgeNewMark } from './BadgeNewMark';
import { BadgeNextDots } from './BadgeNextDots';
import { BadgeName } from './BadgeName';

type BadgeEarnedOverlayProps = {
  // 這次新取得的徽章，依序播放（AC-BADGE-02）
  badges: OverlayItem[];
  onClose: () => void;
  // 換字用：同一套動畫也拿來播獲得服裝，只有文字不同
  texts?: Partial<Record<keyof typeof zhTW.badge.earnedOverlay, string>>;
  // spin：S 形路徑加旋轉 360 度（徽章）；rise：從下往上、由小放大（服裝）
  motion?: 'spin' | 'rise';
  // 圖還沒載好時的灰色佔位：徽章是六角形，服裝動畫用衣服剪影
  placeholder?: 'badge' | 'shirt';
};

// 動畫只用到的欄位，所以服裝也能用同一個動畫
export type OverlayItem = Pick<Badge, 'id' | 'name' | 'iconUrl'>;

const defaultCopy = zhTW.badge.earnedOverlay;

// 動畫約 0.7 秒，名稱淡入後再停這麼久，才換下一個徽章
const HOLD_MS = 3000;
// 開場的「獲得新徽章！」停留時間
const INTRO_MS = 2000;
// 一次最多並排幾枚：平板（768 px 起）與電腦版（1024 px 起）
const TABLET_PAGE_SIZE = 3;
const DESKTOP_PAGE_SIZE = 5;
// S 形動畫 0.7 秒 ＋ 丟出排列 0.55 秒（index.css 的 badge-throw）
const SETTLE_MS = 1250;
// 徽章到畫面正中間的時間（只有一枚時是 S 形動畫；減少動態時是淡入）
const CENTER_MS = 700;
const FADE_MS = 400;
const CAPTION_CLASS =
  'badge-earned-caption text-center text-white drop-shadow-[0_1px_3px_rgb(0_0_0/0.35)]';

// 系統要求減少動態效果，或設定裡關掉了動畫
function useReducedMotion() {
  const isMotionOff = useMotionOff();
  return useMediaQuery('(prefers-reduced-motion: reduce)') || isMotionOff;
}

// 獲得徽章：滿版漸層，徽章轉 360 度、由小放大、沿 S 形路徑移到畫面中央，
// 下方顯示「新獲得」與名稱；右上角白色 X 關閉（FR-BADGE-05）。
// 徽章到中間之後，點畫面、X 或 Escape 才有作用；後面還有徽章時是跳到下一批，最後一批才關閉。
// 後面還有徽章時，X 左邊的 >> 可以直接跳到最後一批。
// 一次取得多個時：手機一個一個換，平板並排最多三枚、電腦版最多五枚；
// 並排時只有中間那枚走 S 形動畫，其餘像分身一樣從它身上丟出去排好。
// 系統開啟「減少動態」時改為淡入（NFR-COM-07，AC-BADGE-07）
// 播徽章之前先停 2 秒顯示「獲得新徽章！」
export function BadgeEarnedOverlay(props: BadgeEarnedOverlayProps) {
  const [isIntroDone, setIntroDone] = useState(false);
  const isReducedMotion = useReducedMotion();
  const hasBadges = props.badges.length > 0;

  useEffect(() => {
    const timer = setTimeout(() => setIntroDone(true), INTRO_MS);
    return () => clearTimeout(timer);
  }, []);

  // 動畫顯示中先停背景音樂，關掉後接續
  useEffect(() => (hasBadges ? muteBgm() : undefined), [hasBadges]);

  if (!hasBadges) return null;
  if (!isIntroDone)
    return <BadgeEarnedIntro isReducedMotion={isReducedMotion} text={props.texts?.intro} />;
  return <BadgeEarnedStage {...props} />;
}

function BadgeEarnedStage({
  badges,
  onClose,
  texts,
  motion: kind = 'spin',
  placeholder = 'badge',
}: BadgeEarnedOverlayProps) {
  const copy = { ...defaultCopy, ...texts };
  const [index, setIndex] = useState(0);
  const isReducedMotion = useReducedMotion();
  const closeRef = useRef<HTMLButtonElement>(null);
  const canDismissRef = useRef(false);
  const { playSfx } = useSfx();
  const isDesktop = useMediaQuery('(min-width: 64rem)');
  const isTablet = useMediaQuery('(min-width: 48rem)');
  const pageSize = isDesktop ? DESKTOP_PAGE_SIZE : isTablet ? TABLET_PAGE_SIZE : 1;
  const shown = badges.slice(index, index + pageSize);
  const hasNext = index + pageSize < badges.length;
  const isRow = shown.length > 1;

  // 每一批各自計時，徽章停到中間才能操作
  const readyMs = isReducedMotion ? FADE_MS : isRow ? SETTLE_MS : CENTER_MS;
  useEffect(() => {
    canDismissRef.current = false;
    const timer = setTimeout(() => {
      canDismissRef.current = true;
    }, readyMs);
    return () => clearTimeout(timer);
  }, [index, readyMs]);

  // 還有下一批時不能整個跳過，只能往下一批
  const dismiss = useCallback(() => {
    if (!canDismissRef.current) return;
    if (!hasNext) {
      onClose();
      return;
    }
    canDismissRef.current = false;
    setIndex((current) => current + pageSize);
  }, [hasNext, pageSize, onClose]);

  function skipToLast() {
    if (!canDismissRef.current) return;
    canDismissRef.current = false;
    setIndex(Math.floor((badges.length - 1) / pageSize) * pageSize);
    // >> 在最後一批會消失，焦點移到關閉鈕
    closeRef.current?.focus();
  }

  // 點畫面任何地方（X 由按鈕自己處理）
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target as Element;
      if (target.closest('dialog[aria-modal]') && !target.closest('button')) dismiss();
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [dismiss]);

  useEffect(() => {
    closeRef.current?.focus();
    // Escape 與 X 相同
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [dismiss]);

  // 還有下一批徽章時，停一會兒就換
  useEffect(() => {
    if (!hasNext) return;
    const timer = setTimeout(() => setIndex((current) => current + pageSize), HOLD_MS);
    return () => clearTimeout(timer);
  }, [hasNext, index, pageSize]);

  // 每一批顯示的同時播一次音效（包含第一批），不比動畫早開始；
  // 音效長 2.1 秒，結束時 NEW 剛好彈出（見下方 BadgeNewMark 的 popDelayMs）
  useEffect(() => {
    playSfx('badge');
  }, [index, playSfx]);

  const first = shown[0];
  if (!first) return null;

  // 第一枚放在中間當主角，其餘排在兩側
  const leadSlot = Math.floor((shown.length - 1) / 2);
  const slots = shown.slice(1);
  slots.splice(leadSlot, 0, first);
  const isThrowing = isRow && !isReducedMotion;
  // 徽章一到定點（並排時是丟出去排好），「新獲得」、名稱與 NEW 就同時出現；音效不跟著動
  const revealMs = readyMs;
  const settleStyle = { animationDelay: `${revealMs}ms` };

  return (
    <dialog
      open
      aria-modal="true"
      aria-label={`${copy.label} ${shown.map((badge) => badge.name).join('、')}`}
      className="m-0 h-dvh max-h-none w-full max-w-none border-0 bg-sky-morning p-0 fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 overflow-hidden"
    >
      {hasNext && (
        <button
          type="button"
          aria-label={copy.skipToLast}
          onClick={skipToLast}
          className="focus-ring absolute top-4 right-17 flex size-11 cursor-pointer items-center justify-center rounded-full text-white"
        >
          <SkipToLastIcon className="size-8" />
        </button>
      )}
      <button
        ref={closeRef}
        type="button"
        aria-label={hasNext ? copy.next : copy.close}
        onClick={dismiss}
        className="absolute top-4 right-4 flex size-11 cursor-pointer items-center justify-center rounded-full text-white outline-hidden"
      >
        <CloseIcon className="size-8" />
      </button>
      {!isReducedMotion && <ConfettiRain />}
      {/* key 換成下一批徽章時，動畫從頭播放 */}
      <div key={first.id} className="flex flex-col items-center gap-6">
        {isRow && (
          <p className={`${CAPTION_CLASS} text-button-l`} style={settleStyle}>
            {copy.label}
          </p>
        )}
        <ul className="flex items-start justify-center gap-(--gap) px-4 [--gap:1.5rem] xl:[--gap:2rem]">
          {slots.map((badge, slot) => {
            const isLead = badge === first;
            // 只有主角走 S 形；分身直接跟著丟出的動畫出現
            const motion = isReducedMotion
              ? 'badge-earned-fade'
              : isLead || !isRow
                ? kind === 'rise'
                  ? 'badge-earned-rise'
                  : 'badge-earned-motion'
                : '';
            const throwClass = !isThrowing
              ? ''
              : isLead
                ? 'badge-throw-lead relative z-10'
                : 'badge-throw-clone';
            return (
              <li
                key={badge.id}
                className={`flex flex-col items-center gap-6 ${throwClass}`}
                // 離中間幾格：丟出前全部疊在中間
                style={{ '--offset': (shown.length - 1) / 2 - slot } as CSSProperties}
              >
                {/* 外層給透視，徽章旋轉到側面才會變成一條線 */}
                <div className="relative" style={{ perspective: 800 }}>
                  {!isReducedMotion && <BadgeSparkles />}
                  <BadgeNewMark
                    isReducedMotion={isReducedMotion}
                    className={isRow ? 'size-12' : 'size-16'}
                    popDelayMs={revealMs}
                  />
                  <div className={motion}>
                    <BadgeIcon
                      src={badge.iconUrl}
                      isEarned
                      placeholder={placeholder}
                      className={isRow ? 'w-36 xl:w-44' : 'w-64'}
                    />
                  </div>
                </div>
                <div
                  className={`${CAPTION_CLASS} flex flex-col items-center gap-1`}
                  style={settleStyle}
                >
                  {!isRow && <p className="text-button-l">{copy.label}</p>}
                  <p className={isRow ? 'w-36 text-title font-bold xl:w-44' : 'text-h1 font-bold'}>
                    <BadgeName name={badge.name} />
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      {/* 後面還有徽章：三個點由左到右依序放大縮小 */}
      {hasNext && <BadgeNextDots />}
    </dialog>
  );
}
