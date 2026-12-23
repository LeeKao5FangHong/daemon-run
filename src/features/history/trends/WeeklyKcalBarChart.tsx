import { useState, type CSSProperties } from 'react';
import { Bar, BarChart, ReferenceArea, ResponsiveContainer, XAxis, YAxis } from 'recharts';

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

type BarSegmentProps = {
  x: number;
  y: number;
  width: number;
  height: number;
  fill?: string;
  isSelected: boolean;
  isTop: boolean;
  isBottom: boolean;
};

const OUTLINE_PX = 3;

// 堆疊長條的一段。選到的週畫外框（淺色深藍、深色橘），長條顏色不變。
// 線畫在長條裡面，不會超出橫軸；段與段之間不畫線，才不會兩條疊成粗線
function BarSegment({ x, y, width, height, fill, isSelected, isTop, isBottom }: BarSegmentProps) {
  if (!(height > 0)) return null;
  const inset = OUTLINE_PX / 2;
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} fill={fill} />
      {isSelected && (
        <path
          d={[
            `M${x + inset},${y}v${height}`,
            `M${x + width - inset},${y}v${height}`,
            isTop && `M${x},${y + inset}h${width}`,
            isBottom && `M${x},${y + height - inset}h${width}`,
          ]
            .filter(Boolean)
            .join('')}
          fill="none"
          stroke="var(--chart-selected-outline, var(--color-primary))"
          strokeWidth={OUTLINE_PX}
        />
      )}
    </g>
  );
}

export function WeeklyKcalBarChart({ weeks, type: onlyType }: WeeklyKcalBarChartProps) {
  const types = onlyType ? [onlyType] : ALL_TYPES;
  const [selected, setSelected] = useState<string>();
  const week = weeks.find((item) => item.weekStart === selected) ?? weeks.at(-1);
  const selectedIndex = week ? weeks.indexOf(week) : -1;
  // 選到的週實際有熱量的類型（由下往上），外框只畫在整根長條的最外圈
  const activeTypes = types.filter((type) => (week?.kcalByType[type] ?? 0) > 0);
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
                shape={(props) => (
                  <BarSegment
                    x={Number(props.x)}
                    y={Number(props.y)}
                    width={Number(props.width)}
                    height={Number(props.height)}
                    fill={props.fill}
                    isSelected={props.index === selectedIndex}
                    isTop={type === activeTypes.at(-1)}
                    isBottom={type === activeTypes[0]}
                  />
                )}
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
