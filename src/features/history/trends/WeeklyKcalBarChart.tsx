import { useState, type CSSProperties } from 'react';
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis } from 'recharts';

import { SelectField } from '@/components/SelectField';
import { zhTW } from '@/locales/zh-TW';
import type { WeeklyKcalResponse } from '@/types/api/trends';
import type { ActivityType } from '@/types/activity';
import { activityTypeSchema } from '@/types/enums';

import { shortDate } from './dates';

const text = zhTW.trends;
const ALL_TYPES = activityTypeSchema.options;
// 座標軸的數字：淺色模式維持 recharts 預設的灰，深色模式由 index.css 的 --chart-axis-text 改淺
const AXIS_TEXT_COLOR = 'var(--chart-axis-text, #666)';

type WeeklyKcalBarChartProps = {
  weeks: WeeklyKcalResponse['weeks'];
  // 只看某一類型時傳入；沒給時三種堆疊
  type?: ActivityType;
};

export function WeeklyKcalBarChart({ weeks, type: onlyType }: WeeklyKcalBarChartProps) {
  const types = onlyType ? [onlyType] : ALL_TYPES;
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
            <XAxis
              dataKey="label"
              tickLine={false}
              fontSize={12}
              tick={{ fill: AXIS_TEXT_COLOR }}
            />
            <YAxis
              width={40}
              tickLine={false}
              axisLine={false}
              fontSize={12}
              tick={{ fill: AXIS_TEXT_COLOR }}
            />
            {types.map((type) => (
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
      {/* 手機版用下拉選單選週（樣式同個人資料頁的時區選單），寬螢幕用一排按鈕 */}
      {week && (
        <SelectField
          label={text.weekLabel}
          hideLabel
          className="mx-auto md:hidden"
          options={weeks.map((item) => ({
            value: item.weekStart,
            label: shortDate(item.weekStart),
          }))}
          value={week.weekStart}
          onChange={setSelected}
        />
      )}
      <div className="flex flex-wrap gap-2 max-md:hidden">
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
          <span className="flex w-full items-center gap-3">
            <span className="font-bold">{text.week(shortDate(week.weekStart))}</span>
            <span aria-hidden="true" className="h-0.5 flex-1 bg-primary/10" />
          </span>
          {types.map((type) => (
            <span key={type} className="inline-flex items-center gap-1">
              <span
                aria-hidden="true"
                className="size-3 rounded-full border-thin border-primary night:border-(--dot)"
                style={
                  {
                    background: `var(--color-activity-${type})`,
                    '--dot': `var(--color-activity-${type})`,
                  } as CSSProperties
                }
              />
              {`${zhTW.activityType[type]} ${Math.round(week.kcalByType[type] ?? 0)} kcal`}
            </span>
          ))}
          <span className="font-bold">
            {text.weekTotal(
              Math.round(onlyType ? (week.kcalByType[onlyType] ?? 0) : week.totalKcal),
            )}
          </span>
        </output>
      )}
    </div>
  );
}
