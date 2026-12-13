import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';

import mascot from '@/assets/mascot/mascot-home.svg';
import { ErrorState } from '@/components/ErrorState';
import { HeaderScenery } from '@/components/HeaderScenery';
import { BadgeIcon } from '@/components/icons/BadgeIcon';
import { BellIcon } from '@/components/icons/BellIcon';
import { CalendarIcon } from '@/components/icons/CalendarIcon';
import { ChartIcon } from '@/components/icons/ChartIcon';
import { CheckIcon } from '@/components/icons/CheckIcon';
import { ChevronRightIcon } from '@/components/icons/ChevronRightIcon';
import { MoodHappyIcon } from '@/components/icons/MoodHappyIcon';
import { MoodOkIcon } from '@/components/icons/MoodOkIcon';
import { MoodSadIcon } from '@/components/icons/MoodSadIcon';
import { NotebookIcon } from '@/components/icons/NotebookIcon';
import { PlayIcon } from '@/components/icons/PlayIcon';
import { SettingsIcon } from '@/components/icons/SettingsIcon';
import { TargetIcon } from '@/components/icons/TargetIcon';
import { LoadingState } from '@/components/LoadingState';
import { BadgeNewMark, BadgeTestGrant, useNewBadges } from '@/features/badge';
import { zhTW } from '@/locales/zh-TW';

import { loadSampleHome, type HomeData } from './api';
import { HomeScenery } from './HomeScenery';
import { getTodayProgress, getWeekProgress, type AchievedDay } from './progress';

const copy = zhTW.home;
const MOOD_ICONS = { happy: MoodHappyIcon, ok: MoodOkIcon, sad: MoodSadIcon };
const CARD_CLASS = 'block rounded-card border-2 border-primary bg-surface p-4 shadow-card';
const TILE_CLASS = `focus-ring press-bounce text-center text-body font-bold whitespace-nowrap ${CARD_CLASS} px-1 lg:flex lg:flex-col lg:items-center lg:justify-center`;
const LINKS = [
  { to: '/history', label: copy.links.records, Icon: NotebookIcon },
  { to: '/overview', label: copy.links.overview, Icon: ChartIcon },
  { to: '/badges', label: copy.links.badges, Icon: BadgeIcon },
  // 通知設定只有桌機版放在捷徑裡
  {
    to: '/notifications/settings',
    label: copy.links.notificationSettings,
    Icon: BellIcon,
    isDesktopOnly: true,
  },
  { to: '/profile', label: copy.links.settings, Icon: SettingsIcon },
];

function DayMark({ day }: { day?: AchievedDay }) {
  if (!day) return <li className="size-11 rounded-full border-2 border-line bg-cream" />;
  const Mood = day.mood && MOOD_ICONS[day.mood];
  return (
    <li>
      <span
        className={`flex size-11 items-center justify-center rounded-full ${Mood ? '' : 'border-2 border-primary bg-green'}`}
      >
        {Mood ? <Mood className="size-11" /> : <CheckIcon />}
        <span className="sr-only">{day.mood ? copy.mood[day.mood] : copy.achieved}</span>
      </span>
    </li>
  );
}

function HomeContent({ data }: { data: HomeData }) {
  const [now] = useState(Date.now);
  const hasNewBadge = useNewBadges().unseenIds.length > 0;
  const { dailyGoal, weeklyGoalCount, activities, nickname } = data;
  const today = getTodayProgress(activities, dailyGoal, now);
  const days = getWeekProgress(activities, dailyGoal, now);
  // 距離保留 1 位小數；無條件捨去，避免未達標卻顯示成目標值
  const done =
    dailyGoal.type === 'distance' ? Math.floor(today.done * 10) / 10 : Math.floor(today.done);

  // 上下兩列等高，「開始運動」落在畫面正中央，其他內容依它往上、往下排。
  // 畫面不夠高時照順序往下排。
  // 桌機版改兩欄（左：招呼、今日目標、本週進度；右：捷徑），「開始運動」在下方橫跨兩欄
  return (
    <div className="relative z-10 mx-auto grid min-h-dvh max-w-120 grid-rows-[1fr_auto_1fr] lg:max-w-240 lg:grid-cols-2 lg:grid-rows-[auto_auto_auto] lg:content-center lg:gap-x-6 lg:gap-y-4 lg:py-18">
      {/* 滿版背景，固定在內容後面。雲的飄動與運動紀錄頁相同；地景另外組，不用 HeaderScenery 的山 */}
      <div className="pointer-events-none fixed inset-0 -z-10 bg-sky-morning">
        <HomeScenery />
        <div className="[&_[data-testid=mountain]]:hidden">
          <HeaderScenery />
        </div>
        {/* 模糊遮罩：蓋在背景上、內容下面。數字越大越模糊 */}
        <div className="absolute inset-0 backdrop-blur-[3px]" />
      </div>
      <div className="row-start-1 flex flex-col justify-end gap-4 pt-18 pb-4 lg:col-start-1 lg:p-0">
        {/* -mb-4 抵掉群組間距，讓角色的腳貼著下方卡片 */}
        <div className="-mb-4 flex items-end justify-between gap-3">
          <div className="min-w-0 pb-4 lg:pb-16.5">
            <h2 className="text-title leading-[calc(1em+4px)] tracking-[2px] whitespace-pre-line wrap-break-word max-lg:relative max-lg:-top-7.5 lg:text-h1 lg:leading-[calc(1em+4px)]">
              {copy.greeting(nickname)}
            </h2>
            {activities.length === 0 && <p className="mt-4 text-body">{copy.empty}</p>}
          </div>
          <img src={mascot} alt="" className="relative z-10 -mb-0.5 h-32 shrink-0" />
        </div>

        <section className={CARD_CLASS}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-button">
              <TargetIcon className="size-5" />
              {copy.dailyTitle}
            </h3>
            <span className="rounded-full bg-lime px-3 text-button">{today.percent}%</span>
          </div>
          <p className="text-stat">
            {done} / {dailyGoal.target} {copy.unit[dailyGoal.type]}
          </p>
          <progress
            aria-label={copy.dailyTitle}
            max={100}
            value={Math.min(today.percent, 100)}
            className="mt-2 h-3 w-full appearance-none overflow-hidden rounded-full [&::-moz-progress-bar]:bg-green [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-green"
          />
        </section>
      </div>

      <Link
        to="/workout/select"
        className="focus-ring press-bounce relative row-start-2 flex h-16 items-center justify-between lg:col-span-2 lg:row-start-3 lg:mt-2 lg:justify-center lg:gap-1 rounded-full border-2 border-primary bg-lime px-6 text-title shadow-card"
      >
        <PlayIcon className="size-7" />
        {copy.start}
        <ChevronRightIcon className="size-6 lg:absolute lg:right-6" />
      </Link>

      <div className="row-start-3 flex flex-col gap-4 py-4 lg:contents">
        <Link
          to="/mood-calendar"
          className={`focus-ring press-bounce lg:col-start-1 lg:row-start-2 ${CARD_CLASS}`}
        >
          <span className="flex flex-wrap justify-between gap-2 text-button">
            <span className="flex items-center gap-1.5">
              <CalendarIcon className="size-5" />
              {copy.weekTitle}
            </span>
            <span>{copy.weekCount(days.length, weeklyGoalCount)}</span>
          </span>
          <ul className="mt-3 flex flex-wrap justify-between gap-1">
            {Array.from({ length: weeklyGoalCount }, (_, index) => (
              <DayMark key={index} day={days[index]} />
            ))}
          </ul>
        </Link>

        <nav
          aria-label={copy.shortcuts}
          className="grid grid-cols-3 gap-2 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:grid-cols-3 lg:grid-rows-3 lg:gap-4"
        >
          {LINKS.map(({ to, label, Icon, isDesktopOnly }) => {
            const isNewBadge = to === '/badges' && hasNewBadge;
            return (
              <Link
                key={to}
                to={to}
                className={`${TILE_CLASS} relative ${isDesktopOnly ? 'max-lg:hidden' : ''}`}
              >
                {to === '/badges' ? (
                  <BadgeIcon className="mx-auto mb-1 size-12" isHighlighted={isNewBadge} />
                ) : (
                  <span className="mx-auto mb-1 flex size-12 items-center justify-center">
                    {/* 齒輪線條佔滿畫布，看起來比其他圖示大，另外縮小；外框高度不變，文字才對齊 */}
                    <Icon className={to === '/profile' ? 'size-10' : 'size-12'} />
                  </span>
                )}
                {/* 有還沒看過的徽章：圖示上色，按鈕右上角加紅色「!」（不蓋住圖示）；進過徽章列表後恢復 */}
                {isNewBadge && (
                  <span className="absolute top-4 right-4 size-0">
                    <BadgeNewMark
                      variant="alert"
                      className="size-8"
                      style={{ animationDelay: '0s' }}
                    />
                  </span>
                )}
                {label}
                {isNewBadge && <span className="sr-only">{zhTW.badge.hasNewBadge}</span>}
              </Link>
            );
          })}
          <BadgeTestGrant className={`${TILE_CLASS} cursor-pointer bg-lime!`} />
        </nav>
      </div>
    </div>
  );
}

export function HomePage({ load = loadSampleHome }: { load?: () => Promise<HomeData> }) {
  const { data, isError, refetch } = useQuery({ queryKey: ['home'], queryFn: load });

  if (data) return <HomeContent data={data} />;
  if (isError) return <ErrorState onRetry={() => void refetch()} />;
  return <LoadingState />;
}
