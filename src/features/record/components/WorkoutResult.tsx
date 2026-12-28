import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router';

import { HeaderScenery } from '@/components/HeaderScenery';
import { Mascot } from '@/components/Mascot';
import { CaloriesIcon } from '@/components/icons/CaloriesIcon';
import { DistanceIcon } from '@/components/icons/DistanceIcon';
import { GiftIcon } from '@/components/icons/GiftIcon';
import { Icon } from '@/components/icons/Icon';
import { PuzzleIcon } from '@/components/icons/PuzzleIcon';
import { TimeIcon } from '@/components/icons/TimeIcon';
import { LandscapeScenery } from '@/components/LandscapeScenery';
import { BadgeEarnedOverlay, ConfettiRain, grantBadges, useBadges } from '@/features/badge';
import { formatDistanceKm, formatKcal } from '@/lib/formatActivity';
import { zhTW } from '@/locales/zh-TW';
import type { ActivityType } from '@/types/activity';
import type { BrokenRecord, PreviousRecords } from '@/types/api/activities';
import { noCoinReward, type CoinReward } from '@/types/api/character';

import { BrokenRecords } from './BrokenRecords';
import { formatDuration } from './resultFormat';
import { CoinRewardSummary } from './CoinRewardSummary';
import { EarnedBadges } from './EarnedBadges';
import { GoalProgressCard } from './GoalProgressCard';

const copy = zhTW.workout;
// 「獲得獎勵」卡片先不顯示，程式保留（之後可能會用到）
const SHOW_REWARDS: boolean = false;
const NO_BADGES: string[] = [];
const NO_RECORDS: BrokenRecord[] = [];
const CARD =
  'w-full rounded-card border-2 border-primary bg-surface p-4 shadow-card night:text-white';

const pad = (value: number) => String(value).padStart(2, '0');

const clock = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

function formatPeriod(startedAt: number, endedAt: number): string {
  const start = new Date(startedAt);
  const day = `${start.getFullYear()}.${pad(start.getMonth() + 1)}.${pad(start.getDate())}`;
  return `${day}  ${clock(start)} - ${clock(new Date(endedAt))}`;
}

function Stat({
  icon,
  label,
  value,
  unit,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  unit?: string;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-2 text-center">
      <p className="flex items-center gap-1.5 text-small text-muted night:text-white">
        <span className="text-primary night:text-white">{icon}</span>
        {label}
      </p>
      <p className="mt-1 text-title tabular-nums">
        {value}
        {/* 沒有數值時「—」和單位之間多留一格 */}
        {unit && (
          <span className={`text-caption ${value === zhTW.stat.empty ? 'ml-2.5' : 'ml-1'}`}>
            {unit}
          </span>
        )}
      </p>
    </div>
  );
}

function Reward({
  className,
  valueClass,
  icon,
  value,
  label,
}: {
  className: string;
  valueClass: string;
  icon: ReactNode;
  value: string;
  label: string;
}) {
  return (
    <li className="flex flex-col items-center">
      <span
        className={`flex size-15 items-center justify-center rounded-full border-2 border-primary ${className}`}
      >
        {icon}
      </span>
      <span className={`mt-2 text-title ${valueClass}`}>{value}</span>
      <span className="text-caption text-muted">{label}</span>
    </li>
  );
}

type WorkoutResultProps = {
  activityType: ActivityType;
  startedAt: number;
  endedAt: number;
  durationSec: number;
  // 沒有紀錄資料時顯示「—」
  distanceM?: number | null;
  kcal?: number | null;
  // 建立紀錄的回應裡這次取得的徽章；沒有保存紀錄就沒有
  earnedBadgeIds?: string[];
  // 這筆紀錄打破的個人紀錄（FR-TRD-05）
  brokenRecords?: BrokenRecord[];
  previousRecords?: PreviousRecords;
  // 這筆紀錄獲得的荷包蛋（FR-COIN-07）；沒有保存紀錄就沒有
  coins?: CoinReward;
};

// 結算頁（Penpot 44）。距離與熱量來自建立的紀錄，沒有紀錄時顯示「—」；獎勵數值還沒有資料顯示「—」，徽章是這筆紀錄取得的
export function WorkoutResult({
  activityType,
  startedAt,
  endedAt,
  durationSec,
  distanceM = null,
  kcal = null,
  earnedBadgeIds = NO_BADGES,
  brokenRecords = NO_RECORDS,
  previousRecords,
  coins = noCoinReward,
}: WorkoutResultProps) {
  // 回應只有 id，名稱與圖示從徽章列表取得
  const { data } = useBadges({});
  const badges = useMemo(
    () =>
      earnedBadgeIds.flatMap((id) => {
        const item = data?.items.find((badge) => badge.id === id);
        return item ? [{ ...item, earnedAt: endedAt }] : [];
      }),
    [data, earnedBadgeIds, endedAt],
  );
  // 有新徽章時，進頁面先播獲得徽章動畫（和首頁「測試」按鈕同一個）；關掉後才飄彩帶
  // 看過的記在瀏覽紀錄，去徽章頁再返回時不重播
  const { state } = useLocation();
  const navigate = useNavigate();
  const [isAnnounced, setAnnounced] = useState(
    () => (state as { badgesSeen?: unknown } | null)?.badgesSeen === true,
  );
  const closeOverlay = useCallback(() => {
    grantBadges(badges.map((badge) => badge.id));
    setAnnounced(true);
    void navigate('.', { replace: true, state: { ...(state as object | null), badgesSeen: true } });
  }, [badges, navigate, state]);
  const isAnnouncing = !isAnnounced && badges.length > 0;

  return (
    <div data-gate className="fixed inset-0 z-30 overflow-y-auto bg-sky-morning text-primary">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <LandscapeScenery isBushStill />
        <div className="[&_[data-testid=mountain]]:hidden">
          <HeaderScenery />
        </div>
        <div className="absolute inset-0 backdrop-blur-[3px]" />
      </div>
      {/* 進頁面時飄一次彩帶；減少動態效果時不顯示 */}
      {!isAnnouncing && (
        <div className="pointer-events-none fixed inset-0 z-10 motion-reduce:hidden">
          <ConfettiRain isOnce />
        </div>
      )}
      {isAnnouncing &&
        createPortal(<BadgeEarnedOverlay badges={badges} onClose={closeOverlay} />, document.body)}
      {/* 按鈕位置同歡迎畫面的「開始」（離底部 64 px），其他內容在按鈕以上垂直置中 */}
      <div className="relative mx-auto flex min-h-full w-full max-w-100 animate-fade-in flex-col items-center px-6 pt-10 pb-16">
        <div className="my-auto flex w-full flex-col items-center gap-4">
          <div className="flex w-full items-end justify-between gap-3">
            <div>
              <h1 className="text-h1">{copy.resultTitle}</h1>
              <p className="mt-1 text-small whitespace-pre-wrap">
                {`${zhTW.activityType[activityType]} · ${formatPeriod(startedAt, endedAt)}`}
              </p>
            </div>
            {/* 腳踩在下面那張卡的上緣，圖層在卡片之上 */}
            <Mascot isHappy className="relative z-10 -mb-4.5 h-28 shrink-0" />
          </div>

          <section className={`${CARD} flex divide-x divide-line px-2`}>
            <Stat
              icon={<DistanceIcon className="size-4.5" />}
              label={copy.distance}
              value={formatDistanceKm(distanceM) ?? zhTW.stat.empty}
              unit="km"
            />
            <Stat
              icon={<TimeIcon className="size-4.5" />}
              label={copy.time}
              value={formatDuration(durationSec)}
            />
            <Stat
              icon={<CaloriesIcon className="size-4.5" />}
              label={copy.calories}
              value={kcal === null ? zhTW.stat.empty : formatKcal(kcal)}
              unit="kcal"
            />
          </section>

          <GoalProgressCard startedAt={startedAt} durationSec={durationSec} className={CARD} />

          <BrokenRecords
            records={brokenRecords}
            previousRecords={previousRecords}
            distanceM={distanceM}
            durationSec={durationSec}
            className={CARD}
          />

          <CoinRewardSummary coins={coins} className={CARD} />

          {SHOW_REWARDS && (
            <section className={CARD}>
              <h2 className="flex items-center gap-2 text-button">
                {/* 黃底紅線 */}
                <GiftIcon className="size-6 text-error [&_rect]:fill-yellow" />
                {copy.rewards}
              </h2>
              <ul className="mt-3 flex justify-around">
                <Reward
                  className="bg-lime"
                  valueClass="text-[#5f8a14]"
                  value={zhTW.stat.empty}
                  label={copy.vitality}
                  icon={
                    <Icon className="size-7">
                      <path d="M13 3L5 14h6l-1 7 8-11h-6z" stroke="currentColor" strokeWidth={2} />
                    </Icon>
                  }
                />
                <Reward
                  className="bg-pink"
                  valueClass="text-[#c2457a]"
                  value={zhTW.stat.empty}
                  label={copy.stamina}
                  icon={
                    <Icon className="size-7 translate-y-px">
                      <path
                        d="M12 20s-8-4.800-8-10.5A4.2 4.2 0 0112 7a4.2 4.2 0 018 2.500C20 15.200 12 20 12 20z"
                        stroke="currentColor"
                        strokeWidth={2}
                      />
                    </Icon>
                  }
                />
                <Reward
                  className="bg-sky"
                  valueClass="text-[#1c7bb8]"
                  value={zhTW.stat.empty}
                  label={copy.shard}
                  icon={<PuzzleIcon className="size-7 translate-x-px -translate-y-px" />}
                />
              </ul>
            </section>
          )}

          <EarnedBadges badges={badges} className={CARD} />
        </div>

        <Link
          to="/"
          replace
          data-sfx="button"
          className="focus-ring press-bounce mt-4 flex h-15 w-65.75 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-lime text-button-xl"
        >
          {copy.backHome}
        </Link>
      </div>
    </div>
  );
}
