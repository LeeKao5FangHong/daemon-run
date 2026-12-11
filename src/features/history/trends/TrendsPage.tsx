import { lazy, Suspense, useState } from 'react';

import { ActivityIcon } from '@/components/ActivityIcon';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { PageFrame } from '@/components/PageFrame';
import { formatDistance } from '@/lib/units';
import { zhTW } from '@/locales/zh-TW';
import { activityTypeSchema } from '@/types/enums';

import type { Period } from './dates';
import { MetricCard } from './MetricCard';
import { PeriodSwitcher } from './PeriodSwitcher';
import { PersonalRecordList } from './PersonalRecordList';
import { StreakCard, StreakRing } from './StreakCard';
import { usePersonalRecords } from './usePersonalRecords';
import { useTrends } from './useTrends';

const text = zhTW.trends;
const TYPE_BG = { walk: 'bg-activity-walk', run: 'bg-activity-run', ride: 'bg-activity-ride' };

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

export function TrendsPage() {
  const [{ period, offset }, setView] = useState<{ period: Period; offset: number }>({
    period: 'week',
    offset: 0,
  });
  const { profile, summary, weekly } = useTrends(period, offset);
  const records = usePersonalRecords();
  const queries = [profile, summary, weekly, records];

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
        <div className="flex items-center gap-3">
          <h2 className="text-body font-bold">{text.all}</h2>
          <span aria-hidden="true" className="h-0.5 flex-1 bg-primary" />
          <p className="text-body text-muted">{text.countLine(current.activityCount)}</p>
        </div>
        {/* 寬螢幕：左邊總量卡，右邊三種運動；窄螢幕上下排列 */}
        <div className="grid gap-3 md:grid-cols-2">
          <div className="grid grid-cols-2 content-center gap-y-2 rounded-card bg-surface py-2 shadow-card">
            {metric(text.metrics.kcal, current.kcal, previous.kcal, 0, 'kcal')}
            {metric(
              text.metrics.time,
              current.movingSec / 3600,
              previous.movingSec / 3600,
              1,
              text.hours,
            )}
            {metric(
              text.metrics.count,
              current.activityCount,
              previous.activityCount,
              0,
              text.times,
            )}
            {metric(text.metrics.days, current.activeDays, previous.activeDays, 0, text.days)}
          </div>
          <ul className="grid content-between gap-2">
            {activityTypeSchema.options.map((type) => {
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
                  className={`flex flex-wrap items-center gap-x-3 rounded-full px-4 py-2 ${TYPE_BG[type]}`}
                >
                  <ActivityIcon type={type} />
                  <span className="text-body font-bold">
                    {text.distanceOf(zhTW.activityType[type])}
                  </span>
                  <span className="ml-auto text-body font-bold">
                    {now.value} {now.unit}
                  </span>
                  <span className="w-full text-right text-small">
                    {isSame ? text.same(period) : text.change(period, amount)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
        <section aria-label={text.weeklyKcal} className="rounded-card bg-surface p-4 shadow-card">
          <h2 className="mb-3 text-body font-bold">{text.weeklyKcal}</h2>
          <Suspense fallback={<LoadingState />}>
            <WeeklyKcalBarChart weeks={weekly.data.weeks} />
          </Suspense>
        </section>
        <div className="grid gap-3">
          <StreakCard
            currentWeeks={records.data.currentStreakWeeks}
            longestWeeks={records.data.longestStreakWeeks}
          />
          <PersonalRecordList records={records.data} unitSystem={unitSystem} />
        </div>
      </>
    );
  }

  return (
    <PageFrame
      title={zhTW.nav.trends}
      backTo="/"
      headerContent={
        records.data && (
          <StreakRing
            currentWeeks={records.data.currentStreakWeeks}
            longestWeeks={records.data.longestStreakWeeks}
          />
        )
      }
    >
      <div className="flex flex-col gap-4">
        <PeriodSwitcher
          period={period}
          offset={offset}
          range={summary.data?.current}
          onChange={(nextPeriod, nextOffset) => setView({ period: nextPeriod, offset: nextOffset })}
        />
        {renderBody()}
      </div>
    </PageFrame>
  );
}
