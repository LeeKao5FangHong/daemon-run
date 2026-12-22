// 逐步導覽：首頁、運動紀錄、目標設定三段，各帳號只自動播放一次
import { useEffect, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router';

import { TourStep } from '@/components/TourStep';
import { activityKeys, isTourDemoOn, startTourDemo, stopTourDemo } from '@/features/history';
import { useAuth } from '@/features/user';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { dismissEntryGuide } from '@/lib/entryGuideStore';
import {
  hasDoneWorkout,
  hasSeenTour,
  isTourAutoStartOn,
  markTourSeen,
  markWorkoutDone,
  setTour,
  useHomeSettled,
  useTour,
  type TourKind,
} from '@/lib/tourStore';
import { zhTW } from '@/locales/zh-TW';

const copy = zhTW.tour;

// '/history/:id' 是任一筆紀錄的詳情
type Path = '/' | '/history' | '/history/:id' | '/record/new' | '/history/deleted' | '/profile';

const isAt = (path: Path, pathname: string) =>
  path === '/history/:id' ? /^\/history\/(?!deleted$)[^/]+$/.test(pathname) : path === pathname;

type Step = {
  path: Path;
  // emphasis 是內文裡要標紅的字，strong 是要加粗的字
  text: {
    title: string;
    description: string;
    action: string;
    emphasis?: string;
    strong?: readonly string[];
  };
  target?: string;
  // 主要按鈕等於替使用者按下目標
  isClick?: boolean;
  // 把選到的每個元件框成一塊
  isGroup?: boolean;
  // 只能按亮起的目標，說明卡上不放按鈕
  isTargetOnly?: boolean;
  // 按下目標後會換到這一頁，換過去才進下一步
  goesTo?: Path;
  // 按下目標後要等它從畫面上消失（刪除完成、確認視窗關閉）才進下一步
  endsWhenGone?: boolean;
  // 按下目標後，等它的這個屬性改變（儲存完成）才進下一步
  endsWhenChanged?: string;
  // 按下說明卡的按鈕時，順便按掉這個元件（收起面板）
  closes?: string;
};

const PICK_TARGET = '[data-tour="history-list"] li button';

// 表單欄位以標籤文字標記
const field = (...labels: string[]) => labels.map((label) => `[data-field="${label}"]`).join(', ');

// 建立紀錄頁：逐欄介紹，看完按「取消」回列表（不會真的建立）
function recordFormSteps(): Step[] {
  const { fields } = zhTW.record;
  const path = '/record/new';
  return [
    {
      path,
      text: copy.recordRequired,
      target: field(fields.type, fields.start, fields.end, fields.distance),
      isGroup: true,
    },
    { path, text: copy.recordTitle, target: field(fields.title) },
    { path, text: copy.recordType, target: field(fields.type) },
    { path, text: copy.recordStart, target: field(fields.start) },
    { path, text: copy.recordEnd, target: field(fields.end) },
    { path, text: copy.recordDistance, target: field(fields.distance) },
    { path, text: copy.recordSource, target: '[data-tour="record-source"]' },
    {
      path,
      text: copy.recordMore,
      target: '[data-tour="record-more"]',
      isClick: true,
      isTargetOnly: true,
    },
    {
      path,
      text: copy.recordOptional,
      target: field(fields.note, fields.tags, fields.mood),
      isGroup: true,
    },
    { path, text: copy.recordAuto, target: field(fields.paceSpeed, fields.kcal), isGroup: true },
    {
      path,
      text: copy.recordBack,
      target: '[data-tour="record-header"] button',
      isClick: true,
      isTargetOnly: true,
      goesTo: '/history',
    },
  ];
}

// 首頁：介紹各個入口
const HOME_STEPS: Step[] = [
  { path: '/', text: copy.welcome },
  { path: '/', text: copy.records, target: '[data-tour="history-link"]' },
  // 首頁的其他入口；限定在 main 裡，才不會指到頁首的通知鈕或選單
  { path: '/', text: copy.trends, target: 'main a[href="/trends"]' },
  { path: '/', text: copy.badges, target: 'main a[href="/badges"]' },
  { path: '/', text: copy.notifications, target: 'main a[href="/notifications"]' },
  { path: '/', text: copy.character, target: 'main a[href="/character"]' },
  { path: '/', text: copy.shop, target: 'main a[href="/shop"]' },
];

// 看一筆紀錄的詳情再回列表
const DETAIL_STEPS: Step[] = [
  {
    path: '/history',
    text: copy.openRecord,
    target: '[data-tour="history-list"] li a',
    isClick: true,
    isTargetOnly: true,
    goesTo: '/history/:id',
  },
  { path: '/history/:id', text: copy.detail, target: '[data-tour="detail-content"]' },
  { path: '/history/:id', text: copy.detailActions, target: '[data-tour="detail-actions"]' },
  // 隱藏再取消隱藏，紀錄回到原本的狀態
  ...[copy.hide, copy.unhide].map((text): Step => ({
    path: '/history/:id',
    text,
    target: '[data-tour="detail-hide"]',
    isClick: true,
    isTargetOnly: true,
    endsWhenChanged: 'data-hidden',
  })),
  {
    path: '/history/:id',
    text: copy.detailMenu,
    target: '[data-menu-button]',
    isClick: true,
    isTargetOnly: true,
  },
  {
    path: '/history/:id',
    text: copy.editEntry,
    target: '[data-tour="edit-history"]',
    isClick: true,
    isTargetOnly: true,
  },
  {
    path: '/history/:id',
    text: copy.editPanel,
    target: 'dialog:has(> [data-tour="edit-history-panel"])',
    closes: `button[aria-label="${zhTW.detail.editHistoryClose}"]`,
  },
  {
    path: '/history/:id',
    text: copy.detailBack,
    target: '[data-tour="detail-header"] button',
    isClick: true,
    isTargetOnly: true,
    goesTo: '/history',
  },
];

const COMMON_STEPS: Step[] = [
  {
    path: '/history',
    text: copy.list,
    target: '[data-tour="history-list"]',
  },
  ...DETAIL_STEPS,
  {
    path: '/history',
    text: copy.create,
    target: '[data-tour="create"]',
    isClick: true,
    isTargetOnly: true,
    goesTo: '/record/new',
  },
  ...recordFormSteps(),
  // 實際刪掉一筆紀錄（可在「最近刪除」找回）
  {
    path: '/history',
    text: copy.select,
    target: '[data-tour="select"]',
    isClick: true,
    isTargetOnly: true,
  },
  {
    path: '/history',
    text: copy.pick,
    target: PICK_TARGET,
    isClick: true,
    isTargetOnly: true,
  },
  {
    path: '/history',
    text: copy.remove,
    target: '[data-tour="delete"]',
    isClick: true,
    isTargetOnly: true,
  },
  {
    path: '/history',
    text: copy.confirm,
    target: '[data-tour="confirm-delete"]',
    isClick: true,
    isTargetOnly: true,
    endsWhenGone: true,
  },
];

const DELETED_STEP: Step = {
  path: '/history',
  text: copy.deleted,
  target: '[data-tour="recently-deleted"]',
  isClick: true,
  isTargetOnly: true,
  goesTo: '/history/deleted',
};

// 到「最近刪除」把剛刪掉的那一筆還原
function restoreSteps(picked: string | undefined): Step[] {
  // 有記下剛刪的那一筆就指它，找不到才指第一筆
  const exact = picked && `[data-tour="history-list"] li button[aria-label="${picked}"]`;
  return [
    {
      path: '/history/deleted',
      text: copy.restoreSelect,
      target: '[data-tour="select"]',
      isClick: true,
      isTargetOnly: true,
    },
    {
      path: '/history/deleted',
      text: copy.restorePick,
      target: exact ? `${exact} || ${PICK_TARGET}` : PICK_TARGET,
      isClick: true,
      isTargetOnly: true,
    },
    {
      path: '/history/deleted',
      text: copy.restore,
      target: '[data-tour="delete"]',
      isClick: true,
      isTargetOnly: true,
      // 還原完成會離開選取模式，按鈕跟著消失
      endsWhenGone: true,
    },
    { path: '/history/deleted', text: copy.restored },
  ];
}

// 手機版的「最近刪除」在側邊選單裡，多一步打開選單；桌機版直接指按鈕
const PHONE_STEPS: Step[] = [
  ...COMMON_STEPS,
  {
    path: '/history',
    text: copy.menu,
    target: '[data-menu-button]',
    isClick: true,
    isTargetOnly: true,
  },
  { path: '/history', text: copy.menuNav, target: '[data-tour="menu-nav"]' },
  DELETED_STEP,
];
const DESKTOP_STEPS: Step[] = [
  ...COMMON_STEPS,
  { ...DELETED_STEP, text: { ...copy.deleted, description: copy.deleted.desktopDescription } },
];

// 目標設定：手機版點卡片會換到設定頁，桌機版在首頁上開視窗
function goalSteps(isDesktop: boolean): Step[] {
  const path = isDesktop ? '/' : '/profile';
  return [
    {
      path: '/',
      text: copy.goalEnter,
      target: '[data-tour="daily-goal"]',
      isClick: true,
      isTargetOnly: true,
      goesTo: isDesktop ? undefined : path,
    },
    { path, text: copy.goalSettings, target: '[data-tour="goal-settings"]' },
    { path, text: copy.goalDaily, target: '[data-tour="goal-daily"]' },
    { path, text: copy.goalWeekly, target: '[data-tour="goal-weekly"]' },
  ];
}

// 剛做完一次運動。三條路徑都算：GPS 紀錄存檔、只計時紀錄存檔、計時頁直接結算。
// 手動建立過去的紀錄不帶這些 state，不算
function isWorkoutDone(pathname: string, state: unknown) {
  const { gpsResult, createdId, result } = (state ?? {}) as Record<string, unknown>;
  if (pathname.startsWith('/workout/live/')) return Boolean(result);
  return pathname === '/record/new' && Boolean(gpsResult ?? createdId);
}

// 這個網址現在該自動播哪一段
function tourFor(pathname: string, userId: string): TourKind | undefined {
  if (pathname === '/history') return hasSeenTour(userId, 'history') ? undefined : 'history';
  if (pathname !== '/') return undefined;
  if (!hasSeenTour(userId, 'home')) return 'home';
  return hasDoneWorkout(userId) && !hasSeenTour(userId, 'goal') ? 'goal' : undefined;
}

// 導覽打開的側邊選單，結束時收起來
function finish() {
  document.querySelector<HTMLElement>('[data-menu-close]')?.click();
  setTour(null);
}

export function TourGuide() {
  const tour = useTour();
  const queryClient = useQueryClient();
  const { pathname, state } = useLocation();
  const isWorkoutResult = isWorkoutDone(pathname, state);
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const { user } = useAuth();
  const isHomeSettled = useHomeSettled();
  // 還沒建立角色的帳號會被導去建立角色，不在這時播
  const userId = user?.hasProfile ? user.id : undefined;
  const kind = tour?.kind;
  const picked = tour?.picked;
  // 固定住陣列，步驟物件才不會每次重畫都換一個、讓下面的 effect 重跑
  const steps = useMemo(() => {
    if (kind === 'goal') return goalSteps(isDesktop);
    if (kind !== 'history') return HOME_STEPS;
    return [...(isDesktop ? DESKTOP_STEPS : PHONE_STEPS), ...restoreSteps(picked)];
  }, [kind, isDesktop, picked]);
  const step = tour ? steps[Math.min(tour.index, steps.length - 1)] : undefined;

  // 運動紀錄導覽一律用範例紀錄示範，不動到真正的紀錄；導覽結束（看完、略過或離開頁面）就移除
  useEffect(() => {
    if (kind !== 'history' || isTourDemoOn()) return;
    startTourDemo();
    void queryClient.invalidateQueries({ queryKey: activityKeys.all });
  }, [kind, queryClient]);

  useEffect(() => {
    if (tour || !isTourDemoOn()) return;
    stopTourDemo();
    void queryClient.invalidateQueries({ queryKey: activityKeys.all });
  }, [tour, queryClient]);

  useEffect(() => {
    if (userId && isWorkoutResult) markWorkoutDone(userId);
  }, [userId, isWorkoutResult]);

  useEffect(() => {
    if (tour || !userId || !isTourAutoStartOn()) return;
    const next = tourFor(pathname, userId);
    // 目標設定導覽要等首頁的獎勵視窗看完（沒有獎勵時馬上就算處理完）
    if (next === 'goal' && !isHomeSettled) return;
    if (next) setTour({ kind: next, index: 0 });
  }, [tour, userId, pathname, isHomeSettled]);

  // 一播放就算看過
  useEffect(() => {
    if (kind && userId) markTourSeen(userId, kind);
  }, [kind, userId]);

  useEffect(() => {
    if (!tour || !step) return;
    if (step.goesTo && isAt(step.goesTo, pathname)) {
      if (tour.index >= steps.length - 1) finish();
      else setTour({ ...tour, index: tour.index + 1 });
    }
    // 用瀏覽器的上一頁離開時結束導覽
    else if (!isAt(step.path, pathname)) setTour(null);
  }, [tour, step, steps.length, pathname]);

  useEffect(() => {
    if (!tour || !step?.endsWhenChanged || !step.target) return undefined;
    const { endsWhenChanged: name, target: selector } = step;
    const read = () => document.querySelector(selector)?.getAttribute(name);
    let first = read();
    const observer = new MutationObserver(() => {
      const value = read();
      // 進到這一步時目標可能還沒出現
      if (first === undefined) first = value;
      else if (value !== undefined && value !== first) setTour({ ...tour, index: tour.index + 1 });
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true });
    return () => observer.disconnect();
  }, [tour, step]);

  useEffect(() => {
    if (!tour || !step?.endsWhenGone || !step.target) return undefined;
    const selector = step.target;
    let hasAppeared = false;
    const check = () => {
      if (document.querySelector(selector)) hasAppeared = true;
      else if (hasAppeared) {
        // 導覽已經介紹「最近刪除」，結束後不用再跳入口引導
        dismissEntryGuide('recentlyDeleted');
        setTour({ ...tour, index: tour.index + 1 });
      }
    };
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [tour, step]);

  // 換頁的那一刻步數還沒往前，goesTo 也算在內，視窗才不會消失再出現
  if (!tour || !step) return null;
  if (!isAt(step.path, pathname) && !(step.goesTo && isAt(step.goesTo, pathname))) return null;

  const isLast = tour.index >= steps.length - 1;
  return (
    <TourStep
      key={tour.kind}
      title={step.text.title}
      description={step.text.description}
      emphasis={step.text.emphasis}
      strong={step.text.strong}
      actionLabel={step.text.action}
      target={step.target}
      progress={copy.progress(tour.index + 1, steps.length)}
      isTargetClickable={step.isClick}
      isTargetOnly={step.isTargetOnly}
      isGroup={step.isGroup}
      onSkip={finish}
      onAction={(target) => {
        if (step.isClick) (target as HTMLElement | undefined)?.click();
        if (step.goesTo || ((step.endsWhenGone || step.endsWhenChanged) && target)) return;
        if (step.closes) document.querySelector<HTMLElement>(step.closes)?.click();
        // 編修紀錄已經介紹過，不用再跳入口引導
        if (step.text === copy.editEntry) dismissEntryGuide('editHistory');
        const next = { ...tour, index: tour.index + 1 };
        if (step.target === PICK_TARGET) {
          next.picked = target?.getAttribute('aria-label')?.replace(/["\\]/g, '\\$&');
        }
        if (isLast) finish();
        else setTour(next);
      }}
    />
  );
}
