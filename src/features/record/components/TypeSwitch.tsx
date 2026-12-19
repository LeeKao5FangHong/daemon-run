import { ActivityIcon } from '@/components/ActivityIcon';
import { zhTW } from '@/locales/zh-TW';
import type { ActivityType } from '@/types/activity';

const TYPES: ActivityType[] = ['run', 'ride', 'walk'];

// 選中那格的底色是該運動的代表色（與活動類型標籤相同）
const THUMB_COLOR = {
  walk: 'bg-activity-walk',
  run: 'bg-activity-run',
  ride: 'bg-activity-ride',
};

type TypeSwitchProps = {
  value: ActivityType;
  onChange: (value: ActivityType) => void;
};

// 運動類型三選一（跑步、自行車、健走）：白色膠囊，選中的底色會水平滑到新的位置
export function TypeSwitch({ value, onChange }: TypeSwitchProps) {
  const index = TYPES.indexOf(value);

  return (
    <fieldset data-field={zhTW.record.fields.type} className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 pl-5 text-small font-bold">{zhTW.record.fields.type}</legend>
      <div className="relative grid h-10 grid-cols-3 rounded-full bg-surface p-1 md:h-11">
        <span
          aria-hidden="true"
          style={{ transform: `translateX(${index * 100}%)` }}
          className={`absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-full border-2 border-primary transition-[transform,background-color] duration-300 ease-bounce motion-reduce:transition-none ${THUMB_COLOR[value]}`}
        />
        {TYPES.map((type) => (
          <label
            key={type}
            className="press-bounce relative flex cursor-pointer items-center justify-center gap-1 rounded-full text-small font-bold night:has-checked:text-ink has-focus-visible:outline-3 has-focus-visible:outline-transparent"
          >
            <input
              type="radio"
              name="activity-type"
              value={type}
              checked={value === type}
              onChange={() => onChange(type)}
              className="sr-only"
            />
            <ActivityIcon type={type} />
            {zhTW.activityType[type]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
