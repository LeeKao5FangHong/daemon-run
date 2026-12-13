import { zhTW } from '@/locales/zh-TW';

type RecordControlsProps = {
  isPaused: boolean;
  onPause: () => void;
  onResume: () => void;
  onFinish: () => void;
};

const BASE =
  'focus-ring press-bounce h-13 flex-1 cursor-pointer rounded-full border-2 border-primary text-button-l text-primary';

// 暫停／繼續與結束運動（Penpot 74、38）：暫停中「繼續」改成主要的黃綠色
export function RecordControls({ isPaused, onPause, onResume, onFinish }: RecordControlsProps) {
  return (
    <div className="flex w-full max-w-80 gap-4">
      <button
        type="button"
        onClick={isPaused ? onResume : onPause}
        className={`${BASE} ${isPaused ? 'bg-lime' : 'bg-pink'}`}
      >
        {isPaused ? zhTW.workout.resume : zhTW.workout.pause}
      </button>
      <button
        type="button"
        onClick={onFinish}
        className={`${BASE} ${isPaused ? 'bg-surface' : 'bg-lime'}`}
      >
        {zhTW.workout.finish}
      </button>
    </div>
  );
}
