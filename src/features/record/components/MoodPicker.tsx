import { MoodHappyIcon } from '@/components/icons/MoodHappyIcon';
import { MoodOkIcon } from '@/components/icons/MoodOkIcon';
import { MoodSadIcon } from '@/components/icons/MoodSadIcon';
import type { Mood } from '@/features/history';
import { zhTW } from '@/locales/zh-TW';

const MOODS = [
  { mood: 'happy', Icon: MoodHappyIcon },
  { mood: 'neutral', Icon: MoodOkIcon },
  { mood: 'sad', Icon: MoodSadIcon },
] as const;

type MoodPickerProps = {
  value: Mood | null;
  onChange: (value: Mood | null) => void;
};

// 心情三個圖示切換；心情是選填，再按一次選中的圖示就取消
export function MoodPicker({ value, onChange }: MoodPickerProps) {
  return (
    <fieldset data-field={zhTW.record.fields.mood} className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 pl-5 text-small font-bold">{zhTW.record.fields.mood}</legend>
      <div className="flex gap-6 px-5">
        {MOODS.map(({ mood, Icon }) => (
          <button
            key={mood}
            type="button"
            aria-pressed={value === mood}
            aria-label={zhTW.history.mood[mood]}
            onClick={() => onChange(value === mood ? null : mood)}
            className={`focus-ring press-bounce cursor-pointer rounded-full transition-opacity ${value === null || value === mood ? 'opacity-100' : 'opacity-40'} ${value === mood ? 'ring-4 ring-primary/30' : ''}`}
          >
            <Icon className="size-11" />
          </button>
        ))}
      </div>
    </fieldset>
  );
}
