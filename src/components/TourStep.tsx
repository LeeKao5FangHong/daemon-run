// 逐步導覽的一步：畫面變暗、亮出目標並顯示說明卡
import { useEffect, useId, useRef, useState } from 'react';

import { zhTW } from '@/locales/zh-TW';

type TourStepProps = {
  title: string;
  // 可以用換行分段
  description: string;
  // 內文裡要標紅的字
  emphasis?: string;
  // 內文裡要加粗的字
  strong?: readonly string[];
  // 要亮出的元件；沒給就只顯示置中的說明卡
  target?: string;
  // 「第幾步／共幾步」
  progress: string;
  actionLabel: string;
  onAction: (target: Element | undefined) => void;
  onSkip: () => void;
  // 亮起的目標本身也可以點（等同主要按鈕）
  isTargetClickable?: boolean;
  // 只能按亮起的目標才往下走：拿掉說明卡上的按鈕，Escape 也沒有反應
  isTargetOnly?: boolean;
  // 把選到的每個元件框成一塊（例如好幾個欄位）
  isGroup?: boolean;
};

type Rect = {
  top: number;
  left: number;
  width: number;
  height: number;
  viewport: number;
  viewportWidth: number;
  disabled: boolean;
};

// 畫面上目前顯示的內容與位置
type View = {
  title: string;
  description: string;
  emphasis?: string;
  strong?: readonly string[];
  progress: string;
  actionLabel: string;
  isTargetClickable: boolean;
  isTargetOnly: boolean;
  rect: Rect | null;
};

const BUTTON_CLASS =
  'focus-ring press-bounce inline-flex h-11 cursor-pointer items-center justify-center rounded-full border-2 border-primary px-5 text-body font-bold';

// 換位置前等說明卡淡出的時間，比下面的 duration-150 多留一點，確定看不到了才換字
const FADE_MS = 190;

// 目標上下要留多少空間才放得下說明卡
const CARD_SPACE = 220;

const spaceFor = (view: View) =>
  view.description.length > LONG_TEXT ? LONG_CARD_SPACE : CARD_SPACE;

function isSameView(a: View | null, b: View) {
  return a?.progress === b.progress && JSON.stringify(a.rect) === JSON.stringify(b.rect);
}

// 框住全部元件的範圍
function unionRect(elements: Element[]) {
  const rects = elements.map((element) => element.getBoundingClientRect());
  const top = Math.min(...rects.map((rect) => rect.top));
  const left = Math.min(...rects.map((rect) => rect.left));
  return {
    top,
    left,
    width: Math.max(...rects.map((rect) => rect.right)) - left,
    height: Math.max(...rects.map((rect) => rect.bottom)) - top,
  };
}

// 同一個選擇器可能有手機、桌機兩顆，取畫面上看得到的那一顆。
// 用「 || 」串起的選擇器照順序試，前面的找不到才用後面的
function findTarget(selector: string): Element | undefined {
  for (const one of selector.split(' || ')) {
    const found = [...document.querySelectorAll(one)].find(
      (element) => element.getBoundingClientRect().width > 0,
    );
    if (found) return found;
  }
  return undefined;
}

// 把內文裡指定的字標紅或加粗
function markText(text: string, emphasis?: string, strong: readonly string[] = []) {
  const marks = [emphasis, ...strong].filter((mark): mark is string => Boolean(mark));
  if (!marks.length) return text;
  const pattern = new RegExp(
    `(${marks.map((mark) => mark.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
  );
  return text.split(pattern).map((part, index) =>
    marks.includes(part) ? (
      <span
        key={index}
        className={`font-bold ${part === emphasis ? 'text-error' : 'text-primary'}`}
      >
        {part}
      </span>
    ) : (
      part
    ),
  );
}

// 內文很長時說明卡比較高
const LONG_TEXT = 60;
const LONG_CARD_SPACE = 340;

// 說明卡要放在哪裡；null 是畫面中央
function cardPosition(rect: Rect | null, space: number) {
  if (!rect) return null;
  const center = rect.left + rect.width / 2;
  const left = Math.max(16, Math.min(center - 171, rect.viewportWidth - 358));
  const bottomSpace = rect.viewport - rect.top - rect.height;
  if (bottomSpace >= space) return { left, top: rect.top + rect.height + 16 };
  if (rect.top >= space) return { left, bottom: rect.viewport - rect.top + 16 };
  // 目標幾乎占滿畫面（紀錄列表）：說明卡疊在下方
  return { left, bottom: 24 };
}

export function TourStep({
  title,
  description,
  emphasis,
  strong,
  target,
  progress,
  actionLabel,
  onAction,
  onSkip,
  isTargetClickable = false,
  isTargetOnly = false,
  isGroup = false,
}: TourStepProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const actionRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  // found 是這一步量到的位置，shown 是畫面上正在顯示的內容
  const [found, setFound] = useState<View | null>(null);
  const [shown, setShown] = useState<View | null>(null);
  const [fadedStep, setFadedStep] = useState<string>();
  const next: View = {
    title,
    description,
    emphasis,
    strong,
    progress,
    actionLabel,
    isTargetClickable,
    isTargetOnly,
    rect: null,
  };
  // 沒有目標的步驟不用量
  const latest = target ? (found?.progress === progress ? found : null) : next;
  // 換到不同位置：先讓說明卡消失，換好文字和位置再出現；位置一樣就直接換字
  const isMoving =
    latest !== null &&
    shown !== null &&
    shown.progress !== progress &&
    JSON.stringify(cardPosition(latest.rect, spaceFor(latest))) !==
      JSON.stringify(cardPosition(shown.rect, spaceFor(shown)));
  const canSwap = latest !== null && (!isMoving || fadedStep === progress);
  if (canSwap && !isSameView(shown, latest)) setShown(latest);
  const view = shown ?? next;
  const rect = view.rect;
  // 一打開就要量目標時，量好之前先不顯示說明卡
  const isHidden = (Boolean(target) && !shown) || isMoving;
  // 畫面還是上一步的時候不接受按鈕，避免看著舊文字按到新步驟
  const isPending = shown ? shown.progress !== progress : Boolean(target);

  useEffect(() => {
    if (!isMoving) return undefined;
    const timer = setTimeout(() => setFadedStep(progress), FADE_MS);
    return () => clearTimeout(timer);
  }, [isMoving, progress]);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  // 目標所在的視窗（確認視窗、側邊選單），已經疊到它上面了
  const raisedAbove = useRef<Element | null>(null);

  // 目標一直找不到或不能按時仍保留按鈕，才不會卡住
  const isLocked = view.isTargetOnly && rect !== null && !rect.disabled;

  // 每一步把焦點放到要按的按鈕，鍵盤可以一路按下去
  useEffect(() => {
    actionRef.current?.focus({ preventScroll: true });
  }, [view.progress, isLocked]);

  // 目標可能還在載入、捲動或滑入中（側邊選單），每個畫格跟著量，停住了才換上去
  useEffect(() => {
    if (!target) return undefined;
    const content = {
      title,
      description,
      emphasis,
      strong,
      progress,
      actionLabel,
      isTargetClickable,
      isTargetOnly,
    };
    const startedAt = performance.now();
    let frame = 0;
    let lastSeen = '';
    let hasScrolled = false;
    const show = (at: Rect | null) => {
      const measuredView = { ...content, rect: at };
      setFound((last) => (isSameView(last, measuredView) ? last : measuredView));
    };
    const measure = () => {
      const element = findTarget(target);
      if (element) {
        const elements = isGroup
          ? [...document.querySelectorAll(target)].filter(
              (one) => one.getBoundingClientRect().width > 0,
            )
          : [element];
        const bounds = unionRect(elements);
        // 大區塊（紀錄列表）不捲動，免得開頭被捲到上面的按鈕下
        if (!hasScrolled && bounds.height < window.innerHeight / 2) {
          // 先讓最後一個進畫面，再讓第一個進畫面
          elements.at(-1)?.scrollIntoView?.({ block: 'nearest' });
          element.scrollIntoView?.({ block: 'nearest' });
        }
        hasScrolled = true;
        // 目標在另一個視窗裡：那個視窗打開得比說明卡晚，重開一次才蓋得過它
        const host = element.closest('dialog');
        const dialog = dialogRef.current;
        if (host && dialog && host !== raisedAbove.current) {
          raisedAbove.current = host;
          dialog.close();
          dialog.showModal();
          actionRef.current?.focus({ preventScroll: true });
        }
        const { top, left, width, height: fullHeight } = unionRect(elements);
        // 超出畫面的部分不框
        const height = Math.min(fullHeight, window.innerHeight - top);
        const box = {
          top,
          left,
          width,
          height,
          viewport: window.innerHeight,
          viewportWidth: window.innerWidth,
          // 儲存中的短暫停用不算，免得說明卡的按鈕閃一下
          disabled: element.matches(':disabled:not([aria-busy="true"])'),
        };
        const seen = JSON.stringify(box);
        // 目標一直在動也不能卡住，超過時間就用目前的位置
        if (seen === lastSeen || performance.now() - startedAt > 600) show(box);
        lastSeen = seen;
      } else if (performance.now() - startedAt > 600) {
        // 一直找不到目標：說明卡照樣顯示在中央
        show(null);
      }
      frame = requestAnimationFrame(measure);
    };
    frame = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(frame);
  }, [
    target,
    isGroup,
    title,
    description,
    emphasis,
    strong,
    progress,
    actionLabel,
    isTargetClickable,
    isTargetOnly,
  ]);

  const act = () => {
    if (!isPending) onAction(target ? findTarget(target) : undefined);
  };
  // 圓鈕與膠囊照原形狀框住，大區塊用卡片圓角
  const radius = rect && rect.height <= 64 ? 9999 : 20;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        if (!isLocked) onSkip();
      }}
      // 瀏覽器連按兩次 Escape 會強制關閉，重新打開
      onClose={() => {
        const dialog = dialogRef.current;
        if (dialog && !dialog.open) dialog.showModal();
      }}
      className={`fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden text-primary backdrop:bg-transparent ${rect ? 'bg-transparent' : 'bg-overlay/60'}`}
    >
      {rect && (
        <span
          aria-hidden="true"
          data-testid="tour-spotlight"
          style={{
            top: rect.top - 4,
            left: rect.left - 4,
            width: rect.width + 8,
            height: rect.height + 8,
            borderRadius: radius,
          }}
          className="pointer-events-none absolute ring-3 ring-lime outline-[200vmax] outline-overlay/60 outline-solid"
        />
      )}
      {rect && view.isTargetClickable && (
        <button
          ref={isLocked ? actionRef : undefined}
          type="button"
          // 沒有其他按鈕時，它就是主要按鈕；否則只給滑鼠、觸控用
          tabIndex={isLocked ? undefined : -1}
          aria-hidden={isLocked ? undefined : true}
          aria-label={isLocked ? view.actionLabel : undefined}
          onClick={act}
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            borderRadius: radius,
          }}
          className="focus-ring absolute cursor-pointer"
        />
      )}
      <div
        style={cardPosition(rect, spaceFor(view)) ?? undefined}
        className={`absolute w-85.5 max-w-[calc(100%-2rem)] rounded-card border-2 border-sky bg-surface px-5 pt-5 pb-4 shadow-dialog transition-opacity duration-150 motion-reduce:transition-none ${isHidden ? 'opacity-0' : ''} ${rect ? '' : 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2'}`}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-[1.125rem] leading-tight font-bold">
            {view.title}
          </h2>
          <p className="shrink-0 text-caption text-muted">{view.progress}</p>
        </div>
        <p
          id={descriptionId}
          className="mt-2.5 text-small leading-snug font-medium whitespace-pre-line text-muted"
        >
          {markText(view.description, view.emphasis, view.strong)}
        </p>
        {!isLocked && (
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button type="button" onClick={onSkip} className={`${BUTTON_CLASS} bg-surface`}>
              {zhTW.tour.skip}
            </button>
            <button
              ref={actionRef}
              type="button"
              onClick={act}
              className={`${BUTTON_CLASS} bg-primary text-surface`}
            >
              {view.actionLabel}
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
}
