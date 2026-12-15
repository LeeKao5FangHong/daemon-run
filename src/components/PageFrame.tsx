import { use, useRef, useState, type ReactNode, type UIEvent } from 'react';
import { useNavigate } from 'react-router';

import { HeaderScenery } from '@/components/HeaderScenery';
import { HeaderActionsContext } from '@/components/headerActions';
import { PageTitleRow } from '@/components/PageTitleRow';

type PageFrameProps = {
  title: string;
  backTo: string;
  // 跨在天空與內容交界上的一排按鈕
  toolbar?: ReactNode;
  // 標題列下方、天空裡的內容。有 pinned 時往下捲會收起，高度固定 136 px 且只在 md 以上顯示
  headerContent?: ReactNode;
  // 固定在頁首最下面、下緣疊出天空的內容
  pinned?: ReactNode;
  // headerContent 收起後（或 data-collapse-target 捲過後），標題右邊改顯示的短文字
  collapsedNote?: string;
  children: ReactNode;
};

// 通知與趨勢頁共用的頁首：沿用運動紀錄列表的天空與山景（PR #67）。
// 頁首固定，電腦版大標停在個人頭像右邊。
// 有 pinned 的頁面，headerContent 像徽章列表的收集進度一樣收起
export function PageFrame({
  title,
  backTo,
  toolbar,
  headerContent,
  pinned,
  collapsedNote,
  children,
}: PageFrameProps) {
  const navigate = useNavigate();
  const actions = use(HeaderActionsContext);
  const collapsibleRef = useRef<HTMLDivElement>(null);
  const [isCollapsed, setCollapsed] = useState(false);

  // 收掉的高度直接寫在捲動區上，每一格捲動都跟得上，不用重新渲染
  const handleScroll = (event: UIEvent<HTMLDivElement>) => {
    const scroller = event.currentTarget;
    const { scrollTop, style } = scroller;
    const height = collapsibleRef.current?.offsetHeight ?? 0;
    const collapse = Math.min(Math.max(scrollTop, 0), height);
    // 圓圈整個捲出去的距離；之後才在標題右邊顯示數值
    const ringGone = height - 19;
    style.setProperty('--collapse', `${collapse}px`);
    style.setProperty('--fade', `${height ? Math.max(0, 1 - collapse / ringGone) : 1}`);
    // 窄螢幕沒有 headerContent：改看內容裡的區塊是不是整塊捲到固定頁首後面了
    const target = scroller.querySelector<HTMLElement>('[data-collapse-target]');
    const header = scroller.querySelector('header');
    const isTargetGone =
      !!target?.offsetHeight &&
      !!header &&
      target.getBoundingClientRect().bottom <= header.getBoundingClientRect().bottom;
    setCollapsed((height > 0 && collapse >= ringGone) || isTargetGone);
  };

  const titleRow = (
    // 返回、標題與通知、選單的位置和其他頁面一致：手機高 72、右邊距 16；電腦版返回鈕由頁首提供
    <PageTitleRow
      title={
        <span className="inline-flex items-center gap-1.5 align-top">
          {title}
          {isCollapsed && collapsedNote && (
            <span className="inline-block animate-fade-in rounded-full bg-surface px-2 text-small leading-7 font-bold tabular-nums">
              {collapsedNote}
            </span>
          )}
        </span>
      }
      onBack={() => void navigate(backTo)}
      action={<div className="-mr-2">{actions}</div>}
      hideBackOnDesktop
      className="max-lg:h-18"
    />
  );

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* 墊在捲動區後面的天空藍：頁首被頂端彈跳拉下來時露出的不是米白 */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-28 bg-sky-top" />
      <div
        onScroll={handleScroll}
        className="relative flex min-h-0 flex-1 flex-col overflow-y-auto"
      >
        {pinned ? (
          // z-10：低於版面右上角的通知、選單（z-20）。-top-34 是 headerContent 的高度
          <header
            className={`sticky top-0 z-10 w-full shrink-0 ${headerContent ? 'md:-top-34' : ''}`}
          >
            {/* 天空到日期列的中段為止，以下鋪米白，捲上來的內容不會從縫隙透出 */}
            <div
              aria-hidden="true"
              className="absolute top-(--collapse,0px) right-0 bottom-8 left-0 overflow-hidden bg-sky-morning lg:[--peak-height:92px]"
            >
              <HeaderScenery />
            </div>
            <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-8 bg-cream" />
            <div className="relative mx-auto w-full max-w-240 px-6">
              <div className="sticky top-0 z-10 -mx-6 px-6">{titleRow}</div>
              <div ref={collapsibleRef} className="opacity-(--fade,1)">
                {headerContent}
              </div>
              <div className="pb-2 max-lg:-mt-0.5">{pinned}</div>
            </div>
          </header>
        ) : (
          <header className="sticky top-0 z-10 shrink-0 overflow-hidden bg-sky-morning pb-12 lg:pb-14 lg:[--peak-height:92px]">
            <HeaderScenery />
            <div className="relative mx-auto w-full max-w-240 px-6">
              {titleRow}
              {headerContent}
            </div>
          </header>
        )}
        <div className="flex-1 shrink-0 bg-cream">
          {toolbar && (
            // 跟著頁首固定：頁首高 120，按鈕和天空下緣重疊 22 px
            <div className="pointer-events-none mx-auto -mt-5.5 flex w-full max-w-240 items-center justify-end gap-3 px-6 *:pointer-events-auto sticky top-24.5 z-20">
              {toolbar}
            </div>
          )}
          <div className={`mx-auto w-full max-w-240 p-6 ${pinned ? 'max-lg:pt-1 lg:pt-3' : ''}`}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
