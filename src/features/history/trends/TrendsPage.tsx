import { lazy, Suspense, useState } from 'react';

import { ActivityIcon } from '@/components/ActivityIcon';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { Skeleton } from '@/components/Skeleton';
import { PageFrame } from '@/components/PageFrame';
import { SegmentedControl } from '@/components/SegmentedControl';
import { formatDistance } from '@/lib/units';
import { zhTW } from '@/locales/zh-TW';
import type { ActivityType } from '@/types/activity';
import type { PersonalRecordsResponse } from '@/types/api/trends';
import { activityTypeSchema } from '@/types/enums';

import type { Period } from './dates';
import { MetricCard } from './MetricCard';
import { PeriodSwitcher } from './PeriodSwitcher';
import { PersonalRecordList } from './PersonalRecordList';
import { StreakCard, StreakRing } from './StreakCard';
import { usePersonalRecords } from './usePersonalRecords';
import { useTrends } from './useTrends';
import { useTypeTotals } from './useTypeTotals';

const text = zhTW.trends;
const TYPE_BG = { walk: 'bg-activity-walk', run: 'bg-activity-run', ride: 'bg-activity-ride' };

const PERIOD_OPTIONS = [
  { value: 'week', label: zhTW.trends.periods.week },
  { value: 'month', label: zhTW.trends.periods.month },
  { value: 'year', label: zhTW.trends.periods.year },
] as const;
const TYPE_OPTIONS: { value: ActivityType | 'all'; label: string }[] = [
  { value: 'all', label: text.typeAll },
  ...activityTypeSchema.options.map((type) => ({ value: type, label: zhTW.activityType[type] })),
];

// 圖表套件較大，進到本頁才載入（NFR-COM-09）
const WeeklyKcalBarChart = lazy(() =>
  import('./WeeklyKcalBarChart').then((module) => ({ default: module.WeeklyKcalBarChart })),
);

// 差異以顯示後的數值相減，畫面上的數字才對得起來
const compare = (now: number, before: number, digits: number, unit: string) => {
  const diff = Number(
    (Number(now.toFixed(digits)) - Number(before.toFixed(digits))).toFixed(digits),
  );
  return {
    amount: `${diff > 0 ? '+' : ''}${diff.toFixed(digits)} ${unit}`,
    isSame: diff === 0,
  };
};

// 目前與最長持續週數：選單一運動類型時用該類型的週數，全部類型用總週數
function streakOf(records: PersonalRecordsResponse, filter: ActivityType | 'all') {
  const type = filter === 'all' ? undefined : filter;
  return {
    currentWeeks:
      (type ? records.currentStreakWeeksByType?.[type] : undefined) ?? records.currentStreakWeeks,
    longestWeeks:
      (type ? records.longestStreakWeeksByType?.[type] : undefined) ?? records.longestStreakWeeks,
  };
}

export function TrendsPage() {
  const [{ period, offset }, setView] = useState<{ period: Period; offset: number }>({
    period: 'week',
    offset: 0,
  });
  const [filter, setFilter] = useState<ActivityType | 'all'>('all');
  const { profile, summary, weekly } = useTrends(period, offset);
  const records = usePersonalRecords();
  const onlyType = filter === 'all' ? undefined : filter;
  // 選單一類型時，熱量、時間、次數、天數由該類型的紀錄在前端加總
  const typeTotals = useTypeTotals(onlyType, summary.data?.current, summary.data?.previous);
  const queries = [profile, summary, weekly, records, typeTotals.current, typeTotals.previous];

  function renderBody() {
    if (queries.some((query) => query.isError)) {
      return (
        <ErrorState
          onRetry={() =>
            queries.filter((query) => query.isError).forEach((query) => void query.refetch())
          }
        />
      );
    }
    if (!profile.data || !summary.data || !weekly.data || !records.data) return <LoadingState />;

    const { current, previous } = summary.data;
    const { unitSystem } = profile.data;
    const types = onlyType ? [onlyType] : activityTypeSchema.options;
    const count = onlyType
      ? current.activityCountByType && (current.activityCountByType[onlyType] ?? 0)
      : current.activityCount;

    const now = onlyType ? typeTotals.current.data : current;
    const before = onlyType ? typeTotals.previous.data : previous;

    const metric = (label: string, now: number, before: number, digits: number, unit: string) => {
      const { amount, isSame } = compare(now, before, digits, unit);
      return (
        <MetricCard
          label={label}
          value={now.toFixed(digits)}
          unit={unit}
          change={isSame ? text.same(period) : text.change(period, amount)}
        />
      );
    };

    return (
      <>
        <StreakCard {...streakOf(records.data, filter)} />
        <div className="flex items-center gap-3">
          <h2 className="text-body font-bold">
            {onlyType ? zhTW.activityType[onlyType] : text.all}
          </h2>
          <span aria-hidden="true" className="h-0.5 flex-1 bg-primary/10" />
          {count !== undefined && <p className="text-body text-muted">{text.countLine(count)}</p>}
        </div>
        {/* 寬螢幕：左邊總量卡，右邊三種運動；窄螢幕上下排列 */}
        <div className={`grid gap-3 ${onlyType ? '' : 'md:grid-cols-2'}`}>
          {now && before && (
            <div className="grid grid-cols-2 content-center gap-y-2 rounded-card bg-surface py-2 shadow-card night:bg-surface-hover">
              {metric(text.metrics.kcal, now.kcal, before.kcal, 0, 'kcal')}
              {metric(
                text.metrics.time,
                now.movingSec / 3600,
                before.movingSec / 3600,
                1,
                text.hours,
              )}
              {metric(text.metrics.count, now.activityCount, before.activityCount, 0, text.times)}
              {metric(text.metrics.days, now.activeDays, before.activeDays, 0, text.days)}
            </div>
          )}
          <ul className="grid content-between gap-3">
            {types.map((type) => {
              const now = formatDistance(current.distanceMByType[type] ?? 0, unitSystem)!;
              const before = formatDistance(previous.distanceMByType[type] ?? 0, unitSystem)!;
              const { amount, isSame } = compare(
                Number(now.value),
                Number(before.value),
                2,
                now.unit,
              );
              return (
                <li
                  key={type}
                  className={`flex items-stretch justify-between gap-3 rounded-full px-4 py-2 shadow-card ${TYPE_BG[type]}`}
                >
                  {/* 左半部撐滿卡片內的高度 */}
                  <span className="flex items-center gap-3">
                    <ActivityIcon type={type} className="size-11 shrink-0" />
                    <span className="text-[1.25rem] font-bold whitespace-nowrap">
                      {text.distanceOf(zhTW.activityType[type])}
                    </span>
                  </span>
                  <span className="flex flex-col items-end pr-2">
                    <span className="text-[1.25rem] font-bold">
                      {now.value} {now.unit}
                    </span>
                    <span className="text-right text-small text-primary/50">
                      {isSame ? text.same(period) : text.change(period, amount)}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
        <section
          aria-label={text.weeklyKcal}
          className="rounded-card bg-surface p-4 shadow-card night:bg-surface-hover"
        >
          <h2 className="mb-3 text-body font-bold">{text.weeklyKcal}</h2>
          <Suspense
            fallback={
              <LoadingState>
                <Skeleton className="h-40 rounded-card" />
              </LoadingState>
            }
          >
            <WeeklyKcalBarChart weeks={weekly.data.weeks} type={onlyType} />
          </Suspense>
        </section>
        <PersonalRecordList records={records.data} unitSystem={unitSystem} type={filter} />
      </>
    );
  }

  return (
    <PageFrame
      title={zhTW.nav.trends}
      backTo="/"
      // 頁首到日期列固定不動；寬螢幕的圓圈圖往下捲時收起，週數改放在標題右邊
      collapsedNote={records.data && text.streakShort(records.data.currentStreakWeeks)}
      pinned={
        <PeriodSwitcher
          period={period}
          offset={offset}
          range={summary.data?.current}
          onChange={(nextPeriod, nextOffset) => setView({ period: nextPeriod, offset: nextOffset })}
        />
      }
      headerContent={records.data && <StreakRing {...streakOf(records.data, filter)} />}
    >
      <div className="flex flex-col gap-3">
        {/* 週月年放在內容裡，跟著頁面捲動；固定在頁首的只有日期列 */}
        <SegmentedControl
          label={text.periodLabel}
          options={PERIOD_OPTIONS}
          value={period}
          isCompact
          onChange={(next) => setView({ period: next, offset: 0 })}
        />
        <SegmentedControl
          label={text.typeLabel}
          options={TYPE_OPTIONS}
          value={filter}
          onChange={setFilter}
          isCompact
          // 選了某一類型時，底塊換成它的顏色
          activeClass={filter === 'all' ? undefined : TYPE_BG[filter]}
          activeTextClass={filter === 'all' ? undefined : 'text-primary night:text-ink'}
        />
        {renderBody()}
      </div>
    </PageFrame>
  );
}
