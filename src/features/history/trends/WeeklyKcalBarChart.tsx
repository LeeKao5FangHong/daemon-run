import { useState } from 'react';
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis } from 'recharts';

import { zhTW } from '@/locales/zh-TW';
import type { WeeklyKcalResponse } from '@/types/api/trends';
import { activityTypeSchema } from '@/types/enums';

import { shortDate } from './dates';

const text = zhTW.trends;
const TYPES = activityTypeSchema.options;

type WeeklyKcalBarChartProps = {
  weeks: WeeklyKcalResponse['weeks'];
};

export function WeeklyKcalBarChart({ weeks }: WeeklyKcalBarChartProps) {
  const [selected, setSelected] = useState<string>();
  const week = weeks.find((item) => item.weekStart === selected) ?? weeks.at(-1);
  const data = weeks.map((item) => ({
    weekStart: item.weekStart,
    label: shortDate(item.weekStart),
    ...item.kcalByType,
  }));

  return (
    <div className="flex flex-col gap-3">
      {/* 圖只給看；數值與操作由下方的按鈕與文字提供（NFR-TRD-03） */}
      <div aria-hidden="true" className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} accessibilityLayer={false}>
            <XAxis dataKey="label" tickLine={false} fontSize={12} />
            <YAxis width={40} tickLine={false} axisLine={false} fontSize={12} />
            {TYPES.map((type) => (
              <Bar
                key={type}
                dataKey={type}
                stackId="kcal"
                fill={`var(--color-activity-${type})`}
                isAnimationActive={false}
                onClick={(_, index) => setSelected(data[index]?.weekStart)}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="flex flex-wrap gap-2">
        {weeks.map((item) => (
          <button
            key={item.weekStart}
            type="button"
            aria-label={text.week(shortDate(item.weekStart))}
            aria-pressed={item === week}
            onClick={() => setSelected(item.weekStart)}
            className={`focus-ring h-11 min-w-14 cursor-pointer rounded-full border-2 border-primary px-2 text-small ${item === week ? 'bg-sky font-bold' : 'bg-surface'}`}
          >
            {shortDate(item.weekStart)}
          </button>
        ))}
      </div>
      {week && (
        <output className="flex flex-wrap gap-x-4 gap-y-1 text-body">
          <span className="font-bold">{text.week(shortDate(week.weekStart))}</span>
          {TYPES.map((type) => (
            <span key={type} className="inline-flex items-center gap-1">
              <span
                aria-hidden="true"
                className="size-3 rounded-full border-thin border-primary"
                style={{ background: `var(--color-activity-${type})` }}
              />
              {`${zhTW.activityType[type]} ${Math.round(week.kcalByType[type] ?? 0)} kcal`}
            </span>
          ))}
          <span className="font-bold">{text.weekTotal(Math.round(week.totalKcal))}</span>
        </output>
      )}
    </div>
  );
}
