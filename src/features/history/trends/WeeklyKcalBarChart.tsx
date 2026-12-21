import { useState, type CSSProperties } from 'react';
import { Bar, BarChart, Cell, ReferenceArea, ResponsiveContainer, XAxis, YAxis } from 'recharts';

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
// 選到的週改用這組顏色（依序、深淺交錯）；第一個是首頁「開始運動」的顏色
const SELECTED_COLORS = ['var(--color-lime)', 'var(--color-green-deep)', 'var(--color-green)'];

type WeeklyKcalBarChartProps = {
  weeks: WeeklyKcalResponse['weeks'];
  // 只看某一類型時傳入；沒給時三種堆疊
  type?: ActivityType;
};

type WeekTickProps = {
  x: number;
  y: number;
  label: string;
  isSelected: boolean;
  isHidden: boolean;
};

// 橫軸日期：隔週標示；選到的週用圓框，旁邊沒標的日期讓出位置
function WeekTick({ x, y, label, isSelected, isHidden }: WeekTickProps) {
  if (!isSelected && isHidden) return null;
  return (
    <g>
      {isSelected && (
        <rect x={x - 21} y={y} width={42} height={18} rx={9} fill="var(--color-lime)" />
      )}
      <text
        x={x}
        y={y + 13}
        textAnchor="middle"
        fontSize={12}
        fontWeight={isSelected ? 700 : 400}
        fill={isSelected ? 'var(--color-ink)' : AXIS_TEXT_COLOR}
      >
        {label}
      </text>
    </g>
  );
}

export function WeeklyKcalBarChart({ weeks, type: onlyType }: WeeklyKcalBarChartProps) {
  const types = onlyType ? [onlyType] : ALL_TYPES;
  const [selected, setSelected] = useState<string>();
  const week = weeks.find((item) => item.weekStart === selected) ?? weeks.at(-1);
  const selectedIndex = week ? weeks.indexOf(week) : -1;
  // 選到的週實際有熱量的類型，顏色照這個順序分配
  const activeTypes = types.filter((type) => (week?.kcalByType[type] ?? 0) > 0);
  // 圖例圓點和選到的長條同色；那週沒有的類型用灰色，整週都沒有時維持原本三色
  const legendColor = (type: ActivityType) => {
    if (activeTypes.length === 0) return `var(--color-activity-${type})`;
    return SELECTED_COLORS[activeTypes.indexOf(type)] ?? 'var(--color-disabled-line)';
  };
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
            {/* 每週一塊看不見的底：點整欄都能選週（沒有熱量的週也是） */}
            {data.map((item) => (
              <ReferenceArea
                key={item.weekStart}
                x1={item.label}
                x2={item.label}
                fillOpacity={0}
                onClick={() => setSelected(item.weekStart)}
              />
            ))}
            <XAxis
              dataKey="label"
              tickLine={false}
              // 每週都標日期的話手機放不下；選到的週一定要標
              interval={0}
              tick={({ x, y, payload, index }) => (
                <WeekTick
                  x={Number(x)}
                  y={Number(y)}
                  label={String(payload.value)}
                  isSelected={index === selectedIndex}
                  isHidden={
                    (data.length - 1 - index) % 2 === 1 || Math.abs(index - selectedIndex) === 1
                  }
                />
              )}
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
              >
                {/* 沒選到的週維持類型顏色但調淡 */}
                {data.map((item, index) => (
                  <Cell
                    key={item.weekStart}
                    {...(index === selectedIndex
                      ? { fill: legendColor(type), stroke: 'var(--color-primary)' }
                      : { fillOpacity: 0.45 })}
                  />
                ))}
              </Bar>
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
                    background: legendColor(type),
                    '--dot': legendColor(type),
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
