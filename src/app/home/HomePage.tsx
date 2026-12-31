import { Fragment, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { ErrorState } from '@/components/ErrorState';
import { HeaderScenery } from '@/components/HeaderScenery';
import { Mascot } from '@/components/Mascot';
import {
  DailyRewardDialog,
  HomeCharacterButton,
  HomeCharacterTile,
  HomeShopButton,
  HomeShopTile,
  useDailyGoalRewarded,
  useWeeklyGoalRewarded,
} from '@/features/character';
import { HomeFriendButton, HomeFriendTile } from '@/features/friend';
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
import { UserIcon } from '@/components/icons/UserIcon';
import { LoadingState } from '@/components/LoadingState';
import { BadgeNewMark, useNewBadges } from '@/features/badge';
import { MoodCalendarDialog } from '@/features/history';
import { SettingsDialog, useProfile } from '@/features/user';
import { isTestToolsEnabled } from '@/lib/testTools';
import { setHomeSettled } from '@/lib/tourStore';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { zhTW } from '@/locales/zh-TW';

import { LandscapeScenery } from '@/components/LandscapeScenery';
import type { Profile } from '@/types/api/account';

import { HomeTestButton } from './HomeTestButton';
import {
  getTodayProgress,
  getWeekProgress,
  localToday,
  mondayOf,
  type AchievedDay,
  type HomeActivity,
} from './progress';
import { useHasAnyActivity, useHomeActivities } from './useHomeActivities';

const copy = zhTW.home;
const MOOD_ICONS = { happy: MoodHappyIcon, neutral: MoodOkIcon, sad: MoodSadIcon };
const CARD_CLASS = 'block rounded-card border-2 border-primary bg-surface p-4 shadow-card';
const TILE_CLASS = `focus-ring press-bounce text-center text-body font-bold whitespace-nowrap ${CARD_CLASS} px-1 lg:flex lg:flex-col lg:items-center lg:justify-center`;
// 今日運動目標與本週運動進度的「已領取」標籤
const CLAIMED_CLASS = 'rounded-full bg-sky px-3 text-[1rem] leading-6 font-bold text-ink';
// 離標題的距離（含 flex 的 0.5rem 間距共 1.125rem）
const CLAIMED_OFFSET = 'ml-2.5';
// 捷徑圖示的線條粗細統一為畫面上約 2.7px（運動紀錄、總覽、商店的粗細）：
// 通知、設定的畫布是 24，放大後會偏粗，所以調細（通知 size-12：1.33；設定 size-10：1.6）
const TILE_ICON_STROKE: Record<string, string> = {
  '/notifications': '**:[stroke-width:1.33]',
  '/profile': '**:[stroke-width:1.6]',
};
const LINKS = [
  { to: '/history', label: copy.links.records, Icon: NotebookIcon },
  { to: '/trends', label: copy.links.overview, Icon: ChartIcon },
  { to: '/badges', label: copy.links.badges, Icon: BadgeIcon },
  { to: '/notifications', label: zhTW.nav.notifications, Icon: BellIcon },
  // 手機版用「好友」換掉「通知」（電腦版有獨立的好友大按鈕，通知照舊）
  { to: '/friends', label: zhTW.menu.friends, Icon: UserIcon },
  { to: '/profile', label: copy.links.settings, Icon: SettingsIcon },
];

function DayMark({ day }: { day?: AchievedDay }) {
  // 七個圈在窄畫面也要排成一列，放不下時等比縮小
  const size = 'aspect-square w-11 min-w-0';
  if (!day) return <li className={`${size} rounded-full border-2 border-line bg-cream`} />;
  const Mood = day.mood && MOOD_ICONS[day.mood];
  return (
    <li className={size}>
      <span
        className={`flex size-full items-center justify-center rounded-full ${Mood ? '' : 'border-2 border-primary bg-green'}`}
      >
        {Mood ? <Mood className="size-full" /> : <CheckIcon />}
        <span className="sr-only">{day.mood ? copy.mood[day.mood] : copy.achieved}</span>
      </span>
    </li>
  );
}

function HomeContent({ profile, activities }: { profile: Profile; activities: HomeActivity[] }) {
  const [now] = useState(Date.now);
  const navigate = useNavigate();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const [isSettingsOpen, setSettingsOpen] = useState(false);
  // 點今日運動目標開設定並展開「設定目標」；其他入口開設定時不指定區塊
  const [settingsSection, setSettingsSection] = useState<'goal'>();
  const [isCalendarOpen, setCalendarOpen] = useState(false);
  const hasNewBadge = useNewBadges().unseenIds.length > 0;
  // 本週有紀錄就一定有紀錄；本週沒有時再問有沒有任何紀錄，讀到「沒有」才顯示鼓勵文字（讀取中不顯示，免得閃一下）
  const hasAnyActivity = useHasAnyActivity(activities.length === 0);
  const hasNoRecords = activities.length === 0 && hasAnyActivity.data === false;
  // 目標一律用目前生效的值；待生效的修改不影響首頁（FR-PROF-08）
  const { nickname, dailyGoalMinutes: goal, weeklyGoalCount } = profile;
  const isGoalUnset = goal === null;
  // 有暱稱的第一句和後面分開，手機版第一句多往上 16 px
  const [hello, ...rest] = copy.greeting(nickname).split('\n');
  const today = localToday(now, profile.timezone);
  const { done, percent: rawPercent } = getTodayProgress(activities, goal, today);
  const days = getWeekProgress(activities, today);
  // 格數為每週目標；達成天數超過目標時多的天數也顯示（FR-HOME-05）
  const markCount = Math.max(weeklyGoalCount, days.length);
  const isWeekDone = days.length >= weeklyGoalCount;
  // 後端發了本週的每週目標獎勵才標「已領取」：只算新增時在 7 天內的紀錄，和「已完成」可能不同（FR-COIN-28、29）
  const isWeeklyRewardClaimed = useWeeklyGoalRewarded(mondayOf(today), isWeekDone);
  // 離開首頁就重設，下次回來再等一次獎勵視窗
  useEffect(() => () => setHomeSettled(false), []);

  // 達成後百分比最多顯示 100%，左邊的完成量改顯示「已達成」
  const percent = Math.min(rawPercent ?? 0, 100);
  const isDailyDone = !isGoalUnset && (rawPercent ?? 0) >= 100;
  // 後端發了今天的目標獎勵才標「已領取」：門檻是 10 分鐘加上每日目標，比「已達成」高（FR-COIN-02、06）
  const isRewardClaimed = useDailyGoalRewarded(today, isDailyDone);
  const dailyTitle = isGoalUnset ? copy.dailyTitleUnset : copy.dailyTitle;

  // 上下兩列等高，「開始運動」落在畫面正中央，其他內容依它往上、往下排。
  // 畫面不夠高時照順序往下排。
  // 桌機版改兩欄（左：招呼、今日目標、本週進度；右：捷徑），沒有「開始運動」：只在手機與平板記錄運動
  return (
    // 欄寬用 minmax(0,1fr)：跟著內容撐開的話，本週七個圈會把整頁擠出右邊；放不下時讓圈縮小
    <div className="relative z-10 mx-auto grid min-h-dvh max-w-120 grid-cols-[minmax(0,1fr)] grid-rows-[1fr_auto_1fr] lg:max-w-240 lg:grid-cols-2 lg:grid-rows-[auto_auto_auto] lg:content-center lg:gap-x-6 lg:gap-y-4 lg:py-18">
      {/* 設了每日目標且今天達標：領獎勵並跳出提示窗 */}
      <DailyRewardDialog
        day={today}
        isAchieved={isDailyDone}
        isReady
        onSettled={() => setHomeSettled(true)}
      />
      {!isDesktop && isTestToolsEnabled && (
        <HomeTestButton
          isRound
          className="focus-ring press-bounce absolute top-3.5 left-0 z-30 flex size-11 cursor-pointer items-center justify-center rounded-full border-2 border-primary bg-lime text-ink hover:shadow-hover"
        />
      )}
      <div className="row-start-1 flex flex-col justify-end gap-4 pt-18 pb-4 lg:col-start-1 lg:p-0">
        {/* -mb-4 抵掉群組間距，讓角色的腳貼著下方卡片 */}
        <div className="-mb-4 flex items-end justify-between gap-3">
          <div className="relative min-w-0 pb-4 lg:pb-16.5">
            <h2 className="text-title leading-[calc(1em+4px)] tracking-[2px] whitespace-pre-line wrap-break-word max-lg:relative max-lg:-top-11.25 max-lg:left-[18px] lg:text-h1 lg:leading-[calc(1em+4px)]">
              <span className="block max-lg:relative max-lg:-top-4">{hello}</span>
              {rest.join('\n')}
            </h2>
            {/* 完全沒有任何紀錄（不分日期與運動類型）時接在招呼語下面（FR-HOME-01）。手機版不佔版面（招呼語維持原位置），貼在招呼語正下方並在逗號換行 */}
            {hasNoRecords && (
              <p className="text-body text-ink/70 max-lg:absolute max-lg:top-full max-lg:left-[18px] max-lg:mt-[-3.3rem] max-lg:w-[calc(100%+4rem)] lg:mt-4">
                {copy.empty.slice(0, copy.empty.indexOf('，') + 1)}
                <br className="lg:hidden" />
                {copy.empty.slice(copy.empty.indexOf('，') + 1)}
              </p>
            )}
          </div>
          <Mascot className="relative z-10 -mb-0.5 h-32 shrink-0" />
        </div>

        {/* 手機與平板：按鈕群組整組上移 20 px（含站在卡片上的角色），招呼語不動 */}
        <section className={`relative ${CARD_CLASS}`}>
          {/* 整張卡片可點：開設定並展開「設定目標」；按鈕蓋在卡片上，卡片裡的標題與進度條維持原本的語意 */}
          <button
            type="button"
            aria-haspopup="dialog"
            data-tour="daily-goal"
            aria-label={copy.dailyEdit}
            onClick={() => {
              // 設定在電腦版是視窗，較窄時是一頁（和「設定」捷徑一樣）
              if (!isDesktop) {
                void navigate('/profile?section=goal');
                return;
              }
              setSettingsSection('goal');
              setSettingsOpen(true);
            }}
            className="focus-ring absolute inset-0 z-10 cursor-pointer rounded-card"
          />
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="flex items-center gap-1.5 text-button">
              <TargetIcon className="size-5" />
              {dailyTitle}
            </h3>
            {/* 規格沒有，文字暫定：後端已發今天的目標獎勵才標示，離標題固定距離 */}
            {isDailyDone && isRewardClaimed && (
              <span className={`${CLAIMED_CLASS} ${CLAIMED_OFFSET}`}>{copy.rewardClaimed}</span>
            )}
            {!isGoalUnset && (
              <span className="ml-auto rounded-full bg-lime px-3 text-button">{percent}%</span>
            )}
          </div>
          {/* 有無目標兩種版面的下半部同高（16 + 數字 36.4 + 間距 8 + 進度條 12 px），卡片大小才不會跳動 */}
          <div className="flex min-h-[calc(1rem+1.75rem*1.3+0.5rem+0.75rem)] flex-col justify-end">
            {isGoalUnset ? (
              // 沒設定目標：沒有進度條，今日時數靠右、字放大
              <p className="text-right text-[2.5rem] leading-none font-bold">
                {`${done} ${copy.unit}`}
              </p>
            ) : (
              <>
                <p className="pt-4 text-stat">
                  {`${isDailyDone ? copy.dailyDone : done} / ${goal} ${copy.unit}`}
                </p>
                {/* 內陰影蓋在整條進度條（軌道與綠色進度）上面，所以疊一層不擋操作的外框 */}
                <div className="relative mt-2">
                  <progress
                    aria-label={dailyTitle}
                    max={100}
                    value={percent}
                    className="block h-3 w-full appearance-none overflow-hidden rounded-full [&::-moz-progress-bar]:bg-green [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-green"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_2px_3px_rgb(0_0_0/0.15)]"
                  />
                </div>
              </>
            )}
          </div>
        </section>
      </div>

      <Link
        to="/workout/gps"
        data-sfx="button"
        className="focus-ring press-bounce relative row-start-2 flex h-16 items-center justify-between rounded-full border-2 border-primary bg-lime px-6 text-title shadow-card lg:hidden"
      >
        <PlayIcon className="size-7" />
        {copy.start}
        <ChevronRightIcon className="size-6" />
      </Link>

      <div className="row-start-3 flex flex-col gap-4 py-4 lg:contents">
        <Link
          to="/mood-calendar"
          data-sfx="button"
          aria-haspopup="dialog"
          // 原地開視窗：換頁的話首頁會卸載再重畫，背景會閃一下
          onClick={(event) => {
            event.preventDefault();
            setCalendarOpen(true);
          }}
          className={`focus-ring press-bounce lg:col-start-1 lg:row-start-2 ${CARD_CLASS}`}
        >
          <span className="flex flex-wrap items-center gap-2 text-button">
            <span className="flex items-center gap-1.5">
              {/* 線寬加粗到和上面標靶的色環差不多（約 2.5px） */}
              <CalendarIcon className="size-5 [&_*]:stroke-3" />
              {copy.weekTitle}
            </span>
            {/* 規格沒有，文字暫定（同今日運動目標）：後端已發本週的每週目標獎勵才標示，離標題固定距離 */}
            {isWeekDone && isWeeklyRewardClaimed && (
              <span className={`${CLAIMED_CLASS} ${CLAIMED_OFFSET}`}>{copy.rewardClaimed}</span>
            )}
            <span className="ml-auto flex items-center gap-2">
              {copy.weekCount(days.length, weeklyGoalCount)}
            </span>
          </span>
          {/* 不論幾個圈，間距都和七個圈時一樣（7 × 2.75rem = 19.25rem），整組置中 */}
          <ul className="mt-3 flex justify-center gap-[max(0.25rem,calc((100%-19.25rem)/6))]">
            {Array.from({ length: markCount }, (_, index) => (
              <DayMark key={index} day={days[index]} />
            ))}
          </ul>
        </Link>

        {/* 桌機版右欄：捷徑在上，大按鈕貼著下緣，和左欄「本週運動進度」的下緣對齊 */}
        <div className="flex flex-col gap-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-0 lg:min-h-full lg:justify-between">
          <nav
            aria-label={copy.shortcuts}
            className="grid grid-cols-3 gap-2 lg:min-h-0 lg:flex-1 lg:grid-cols-3 lg:grid-rows-2 lg:gap-4"
          >
            {LINKS.filter(({ to }) =>
              isDesktop ? to !== '/friends' : to !== '/notifications',
            ).map(({ to, label, Icon }) => {
              const isNewBadge = to === '/badges' && hasNewBadge;
              // 設定：手機版進設定頁，電腦版在首頁上開視窗
              const isSettings = to === '/profile';
              const tile = (
                <>
                  {to === '/badges' ? (
                    <BadgeIcon className="mx-auto mb-1 size-12" isHighlighted={isNewBadge} />
                  ) : (
                    <span className="mx-auto mb-1 flex size-12 items-center justify-center">
                      {/* 齒輪線條佔滿畫布，看起來比其他圖示大，另外縮小；外框高度不變，文字才對齊 */}
                      <Icon
                        className={`${to === '/profile' ? 'size-10' : 'size-12'} ${TILE_ICON_STROKE[to] ?? ''}`}
                      />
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
                </>
              );
              return (
                <Fragment key={to}>
                  {/* 手機版沒有設定捷徑（設定在選單），原本的位置放「我的角色」 */}
                  {isSettings ? (
                    !isDesktop && <HomeCharacterTile className={`${TILE_CLASS} relative`} />
                  ) : to === '/friends' ? (
                    // 手機版的「好友」：有待處理的好友申請時右上角顯示「!」
                    <HomeFriendTile className={`${TILE_CLASS} relative`} />
                  ) : (
                    <Link
                      to={to}
                      data-sfx="button"
                      data-tour={to === '/history' ? 'history-link' : undefined}
                      className={`${TILE_CLASS} relative`}
                    >
                      {tile}
                    </Link>
                  )}
                  {isSettings && isDesktop && (
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      onClick={() => {
                        setSettingsSection(undefined);
                        setSettingsOpen(true);
                      }}
                      className={`${TILE_CLASS} relative cursor-pointer`}
                    >
                      {tile}
                    </button>
                  )}
                </Fragment>
              );
            })}
            {/* 手機版：最後一格是「商店」（測試鈕在左上角）。電腦版：測試功能關閉時最後一格留空（NFR-COM-14） */}
            {!isDesktop && <HomeShopTile className={`${TILE_CLASS} relative`} />}
            {isDesktop && isTestToolsEnabled && (
              <HomeTestButton className={`${TILE_CLASS} cursor-pointer bg-lime!`} />
            )}
          </nav>
          {/* 我的角色、商店大按鈕（FR-CHAR-01）；桌機版放右欄，對齊本週運動進度下方 */}
          {isDesktop && (
            <div className="flex flex-col gap-4">
              {/* 我的角色與好友並排，各占一半 */}
              <div className="flex gap-4">
                <HomeCharacterButton className="w-auto! min-w-0 flex-1 gap-2! px-4!" />
                <HomeFriendButton className="flex-1" />
              </div>
              <HomeShopButton />
            </div>
          )}
        </div>
      </div>
      {isCalendarOpen && <MoodCalendarDialog onClose={() => setCalendarOpen(false)} />}
      {isSettingsOpen && (
        <SettingsDialog openSection={settingsSection} onClose={() => setSettingsOpen(false)} />
      )}
    </div>
  );
}

// 滿版背景，固定在內容後面。雲的飄動與運動紀錄頁相同；地景另外組，不用 HeaderScenery 的山。
// 放在 HomePage 而不是 HomeContent：從其他頁面回來、資料還在載入時背景也要在，花叢才不會消失再冒出來
function HomeBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 bg-sky-morning">
      <LandscapeScenery />
      <div className="[&_[data-testid=mountain]]:hidden">
        <HeaderScenery />
      </div>
      {/* 模糊遮罩：蓋在背景上、內容下面。數字越大越模糊 */}
      <div className="absolute inset-0 backdrop-blur-[3px]" />
    </div>
  );
}

// 首頁（FR-HOME-01..07）：個人資料（暱稱、目標、時區）與本週紀錄都讀到才顯示
export function HomePage() {
  const { profile, isLoading, refetch: refetchProfile } = useProfile();
  const week = useHomeActivities(profile?.timezone);

  const body =
    profile && week.data ? (
      <HomeContent profile={profile} activities={week.data} />
    ) : (!isLoading && !profile) || week.isError ? (
      <ErrorState
        // 沒有個人資料時只重讀它；讀到時區後本週紀錄會自己開始讀
        onRetry={() => void (profile ? week.refetch() : refetchProfile())}
      />
    ) : (
      <LoadingState />
    );
  // relative z-10 讓背景（-z-10）留在這一層裡，不會被外殼的米白底蓋住
  return (
    <div className="relative z-10">
      <HomeBackground />
      {body}
    </div>
  );
}
