import { useState } from 'react';

import { ActivityIcon } from '@/components/ActivityIcon';
import { BottomSheet } from '@/components/BottomSheet';
import { CalendarIcon } from '@/components/icons/CalendarIcon';
import { formatDate } from '@/lib/formatActivity';
import { DAY_MS, startOfDay } from '@/lib/taipeiTime';
import { zhTW } from '@/locales/zh-TW';

import { FILTER_MOODS, FILTER_TYPES, NO_FILTERS } from '../filters';
import type { ActivityFilters } from '../types';
import { DateRangeSheet } from './DateRangeSheet';
import { DistanceRange } from './DistanceRange';
import { MoodMark } from './MoodMark';

const MIN_LIMIT_KM = 10;

type FilterSheetProps = {
  filters: ActivityFilters;
  // 所有紀錄中最長的距離
  maxDistanceM: number;
  onApply: (filters: ActivityFilters) => void;
  onCancel: () => void;
};

const TYPE_COLOR = {
  walk: 'bg-activity-walk',
  run: 'bg-activity-run',
  ride: 'bg-activity-ride',
};

const CHIP_CLASS =
  'focus-ring press-bounce h-10 cursor-pointer rounded-full border-2 border-primary px-3 text-small font-bold whitespace-nowrap';

const LABEL_CLASS = 'mb-1.5 text-small font-bold text-muted';

function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((value) => value !== item) : [...list, item];
}

// 篩選條件（Penpot「55_Filter_Sheet」）：按「套用篩選」才生效
export function FilterSheet({ filters, maxDistanceM, onApply, onCancel }: FilterSheetProps) {
  const copy = zhTW.history.filterSheet;
  // 上限至少 10 km，紀錄更長時以最長的那筆為準（無條件進位到小數一位）
  const limit = Math.max(MIN_LIMIT_KM, Math.ceil(maxDistanceM / 100) / 10);
  const [draft, setDraft] = useState(filters);
  const [isPickingDate, setIsPickingDate] = useState(false);

  const min = Math.min((draft.minDistanceM ?? 0) / 1000, limit);
  const max = Math.min(draft.maxDistanceM === null ? limit : draft.maxDistanceM / 1000, limit);

  // 還沒選日期時顯示昨天到今天，但不拿來篩選
  const [today] = useState(() => startOfDay(Date.now()));
  const fromDay = draft.fromDay ?? today - DAY_MS;
  const toDay = draft.toDay ?? today;
  const hasDate = draft.fromDay !== null;

  return (
    <>
      <BottomSheet title={copy.title} closeLabel={copy.close} onCancel={onCancel}>
        <fieldset className="mt-2 border-0 p-0">
          <legend className={LABEL_CLASS}>{copy.type}</legend>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={draft.types.length === 0}
              onClick={() => setDraft({ ...draft, types: [] })}
              className={`${CHIP_CLASS} ${draft.types.length === 0 ? 'bg-primary text-surface' : 'bg-surface'}`}
            >
              {copy.allTypes}
            </button>
            {FILTER_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={draft.types.includes(type)}
                onClick={() => {
                  const types = toggle(draft.types, type);
                  // 三種都選等於全部，自動跳回「全部」
                  setDraft({ ...draft, types: types.length === FILTER_TYPES.length ? [] : types });
                }}
                // 選中時底色是該運動的代表色
                className={`${CHIP_CLASS} inline-flex items-center gap-1 ${draft.types.includes(type) ? TYPE_COLOR[type] : 'bg-surface'}`}
              >
                <ActivityIcon type={type} />
                {zhTW.activityType[type]}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="mt-4 border-0 p-0">
          <legend className={LABEL_CLASS}>{copy.dateRange}</legend>
          <div className="flex items-center gap-2">
            {[
              { label: copy.startDate, day: fromDay },
              { label: copy.endDate, day: toDay },
            ].map(({ label, day }, index) => (
              <div key={label} className="contents">
                {index === 1 && <span aria-hidden="true">～</span>}
                <button
                  type="button"
                  aria-label={`${label} ${formatDate(day)}`}
                  onClick={() => setIsPickingDate(true)}
                  className={`focus-ring press-bounce flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border-2 border-primary text-small font-bold ${hasDate ? '' : 'text-primary/50'}`}
                >
                  {formatDate(day)}
                  <CalendarIcon className="size-5 text-primary" />
                </button>
              </div>
            ))}
          </div>
        </fieldset>

        <fieldset className="mt-4 border-0 p-0">
          <legend className="sr-only">{copy.distance}</legend>
          <div className="mb-1.5 flex justify-between text-small font-bold">
            <span aria-hidden="true" className="text-muted">
              {copy.distance}
            </span>
            <span>{copy.kmRange(min, max)}</span>
          </div>
          <DistanceRange
            min={min}
            max={max}
            limit={limit}
            onChange={(nextMin, nextMax) =>
              setDraft({
                ...draft,
                // 拉到兩端代表不限，沒有距離的紀錄才不會被排除
                minDistanceM: nextMin <= 0 ? null : Math.round(nextMin * 1000),
                maxDistanceM: nextMax >= limit ? null : Math.round(nextMax * 1000),
              })
            }
          />
          <div className="flex justify-between text-caption text-muted">
            <span>0</span>
            <span>{maxDistanceM / 1000 > MIN_LIMIT_KM ? copy.longest(limit) : `${limit} km`}</span>
          </div>
        </fieldset>

        <fieldset className="mt-3 border-0 p-0">
          <legend className={LABEL_CLASS}>{copy.mood}</legend>
          <div className="flex justify-around">
            {FILTER_MOODS.map((mood) => {
              const isOn = draft.moods.includes(mood);
              return (
                <button
                  key={mood}
                  type="button"
                  aria-pressed={isOn}
                  onClick={() => setDraft({ ...draft, moods: toggle(draft.moods, mood) })}
                  className="focus-ring press-bounce flex cursor-pointer flex-col items-center gap-1 rounded-input px-2 text-caption font-bold"
                >
                  <span
                    aria-hidden="true"
                    className={`flex size-13 items-center justify-center rounded-full border-2 ${isOn ? 'border-primary bg-lime/40' : 'border-transparent'}`}
                  >
                    <MoodMark mood={mood} className="size-10" />
                  </span>
                  <span className={isOn ? '' : 'text-muted'}>{zhTW.history.mood[mood]}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            // 重設只改這個面板的內容，仍要按「套用篩選」才生效
            onClick={() =>
              setDraft({ ...draft, ...NO_FILTERS, keyword: draft.keyword, tagIds: draft.tagIds })
            }
            className="focus-ring press-bounce h-13 flex-1 cursor-pointer rounded-full border-2 border-primary bg-surface text-button"
          >
            {copy.reset}
          </button>
          <button
            type="button"
            onClick={() => onApply(draft)}
            className="focus-ring press-bounce h-13 flex-[2] cursor-pointer rounded-full border-2 border-primary bg-lime text-button"
          >
            {copy.apply}
          </button>
        </div>
      </BottomSheet>
      {/* 放在面板外面，日期視窗的點擊與 Escape 才不會同時關掉篩選面板 */}
      {isPickingDate && (
        <DateRangeSheet
          from={fromDay}
          to={toDay}
          today={today}
          onCancel={() => setIsPickingDate(false)}
          onConfirm={(from, to) => {
            setDraft({ ...draft, fromDay: from, toDay: to });
            setIsPickingDate(false);
          }}
        />
      )}
    </>
  );
}
