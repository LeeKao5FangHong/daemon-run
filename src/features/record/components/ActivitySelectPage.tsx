import { Link, useLocation } from 'react-router';

import { ActivityIcon } from '@/components/ActivityIcon';
import { HeaderScenery } from '@/components/HeaderScenery';
import { BackIcon } from '@/components/icons/BackIcon';
import { LandscapeScenery } from '@/components/LandscapeScenery';
import { useGoBack } from '@/hooks/useGoBack';
import { isGpsNeverAsked, isGpsOff } from '@/lib/gps';
import { zhTW } from '@/locales/zh-TW';
import type { ActivityType } from '@/types/activity';

// 順序依 Penpot 07；卡片底色用各運動的代表色
const CARDS: { type: ActivityType; color: string }[] = [
  { type: 'run', color: 'bg-activity-run' },
  { type: 'ride', color: 'bg-activity-ride' },
  { type: 'walk', color: 'bg-activity-walk' },
];

// 開始運動前選擇類型（issue #78，Penpot 07_ChooseMove）
export function ActivitySelectPage() {
  const goBack = useGoBack(isGpsOff() && isGpsNeverAsked() ? '/' : '/workout/gps');
  // 定位畫面選的「不使用 GPS」接著帶到計時頁
  const { state } = useLocation();

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-sky-morning">
        <LandscapeScenery />
        <div className="[&_[data-testid=mountain]]:hidden">
          <HeaderScenery />
        </div>
        {/* 和首頁一樣的模糊遮罩 */}
        <div className="absolute inset-0 backdrop-blur-[3px]" />
      </div>
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex w-full max-w-100 flex-col px-6 pt-10 pb-10 lg:pt-20">
          <button
            type="button"
            aria-label={zhTW.nav.back}
            onClick={goBack}
            className="focus-ring press-bounce -ml-3 inline-flex size-11 cursor-pointer items-center justify-center self-start rounded-full lg:hidden"
          >
            <BackIcon className="size-7" />
          </button>
          <h1 className="mt-4 text-left text-h1 whitespace-pre-line">{zhTW.workout.selectTitle}</h1>
          <ul className="mt-10 flex flex-col gap-6">
            {CARDS.map(({ type, color }) => (
              <li key={type}>
                <Link
                  to={`/workout/live/${type}`}
                  state={state}
                  data-sfx="button"
                  className={`focus-ring press-bounce flex min-h-30 items-center justify-center gap-5 rounded-card border-2 border-primary px-6 py-4 shadow-card hover:shadow-hover ${color}`}
                >
                  <ActivityIcon type={type} className="size-12 shrink-0" />
                  <span className="flex flex-col items-center gap-2">
                    <span className="text-h1">{zhTW.activityType[type]}</span>
                    <span className="text-small font-bold">{zhTW.workout.descriptions[type]}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-12 text-center text-small font-bold">{zhTW.workout.selectFooter}</p>
        </div>
      </div>
    </div>
  );
}
