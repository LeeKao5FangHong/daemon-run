import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import bladesDusk from '@/assets/scenery/grass-blades-afternoon.svg';
import bladesDay from '@/assets/scenery/grass-blades-morning.svg';
import bladesNight from '@/assets/scenery/grass-blades-night.svg';
import bushDusk from '@/assets/scenery/flower-bush-afternoon.svg';
import bushDay from '@/assets/scenery/flower-bush-morning.svg';
import bushNight from '@/assets/scenery/flower-bush-night.svg';
import grassDusk from '@/assets/scenery/ground-grass-afternoon.svg';
import grassDay from '@/assets/scenery/ground-grass-morning.svg';
import grassNight from '@/assets/scenery/ground-grass-night.svg';
import rideDusk from '@/assets/scenery/ground-ride-afternoon.svg';
import rideDay from '@/assets/scenery/ground-ride-morning.svg';
import rideNight from '@/assets/scenery/ground-ride-night.svg';
import mountainDusk from '@/assets/scenery/mountain-afternoon.svg';
import mountainDay from '@/assets/scenery/mountain-morning.svg';
import mountainNight from '@/assets/scenery/mountain-night.svg';
import skyNight from '@/assets/scenery/sky-night.svg';
import runDusk from '@/assets/scenery/ground-run-afternoon.svg';
import runDay from '@/assets/scenery/ground-run-morning.svg';
import runNight from '@/assets/scenery/ground-run-night.svg';
import walkDusk from '@/assets/scenery/ground-walk-afternoon.svg';
import walkDay from '@/assets/scenery/ground-walk-morning.svg';
import walkNight from '@/assets/scenery/ground-walk-night.svg';
import { LandscapeScenery } from '@/components/LandscapeScenery';
import { overrideStatusBar } from '@/lib/systemBars';
import { useDark } from '@/lib/theme';
import type { ActivityType } from '@/types/activity';

import type { DayPeriod } from '../dayPeriod';

const THEMES = {
  day: {
    sky: 'bg-sky-morning',
    mountain: mountainDay,
    bush: bushDay,
    grass: grassDay,
    blades: bladesDay,
    sand: { run: runDay, ride: rideDay, walk: walkDay },
  },
  dusk: {
    sky: 'bg-sky-dusk',
    mountain: mountainDusk,
    bush: bushDusk,
    grass: grassDusk,
    blades: bladesDusk,
    sand: { run: runDusk, ride: rideDusk, walk: walkDusk },
  },
  night: {
    // 夜晚的天空用素材 sky-night.svg，旋轉 180 度
    sky: '',
    mountain: mountainNight,
    bush: bushNight,
    grass: grassNight,
    blades: bladesNight,
    sand: { run: runNight, ride: rideNight, walk: walkNight },
  },
} satisfies Record<DayPeriod, unknown>;

// 各時段天空最上緣的顏色（同 index.css 的 bg-sky-morning、bg-sky-dusk 與 sky-night.svg）
const SKY_TOP: Record<DayPeriod, string> = { day: '#75c4e9', dusk: '#f07f24', night: '#724c92' };

// 後方花叢轉一圈的秒數：移動越快的運動轉得越快
const BUSH_SPIN_SECONDS: Record<ActivityType, number> = { walk: 90, run: 60, ride: 25 };

// 換時段會用到的圖先載好，切換時才不會卡住或缺圖
function usePreload() {
  useEffect(() => {
    for (const { mountain, bush, grass, blades, sand } of Object.values(THEMES)) {
      for (const src of [mountain, bush, grass, blades, ...Object.values(sand)]) {
        new Image().src = src;
      }
    }
    new Image().src = skyNight;
  }, []);
}

type SceneryProps = {
  activityType: ActivityType;
  isBushStill: boolean;
  // 地板往下移幾 px，山維持原本的位置（預設 0）
  floorDrop?: number;
  // 地板（步道、草地、花叢）的放大倍率 class，以步道頂端為中心，往下與往兩側變大；預設依螢幕寬度
  floorClass?: string;
  // 手機、平板版山與地板的固定寬度，見 LandscapeScenery
  sceneWidth?: number;
};

type PeriodSceneryProps = SceneryProps & {
  period: DayPeriod;
  // 整頁的背景（計時頁、定位頁）：Android App 的狀態列跟著天空最上緣換色。放在卡片裡時不設定
  isPageBackground?: boolean;
};

function Scene({
  period,
  activityType,
  isBushStill,
  floorDrop = 0,
  floorClass = 'scale-[1.1] sm:scale-[1.25] lg:scale-[1.55]',
  sceneWidth,
}: SceneryProps & { period: DayPeriod }) {
  const theme = THEMES[period];

  return (
    <div className={`absolute inset-0 ${theme.sky}`}>
      {period === 'night' && (
        <img src={skyNight} alt="" className="absolute inset-0 size-full rotate-180 object-cover" />
      )}
      <LandscapeScenery
        lift={50 - floorDrop}
        mountainRaise={50 + floorDrop}
        mobileMountainScale={1.3}
        mobileMountainShift={30}
        flowerDrop={30}
        grassBrightness={1.1}
        flowerScale={1.15}
        // 步道邊緣要切到畫面左下、右下角；螢幕越寬需要放得越大
        floorClass={floorClass}
        sceneWidth={sceneWidth}
        bushSpinSeconds={BUSH_SPIN_SECONDS[activityType]}
        isBushStill={isBushStill}
        assets={{
          mountain: theme.mountain,
          bush: theme.bush,
          grass: theme.grass,
          blades: theme.blades,
          sand: theme.sand[activityType],
        }}
      />
    </div>
  );
}

// 花叢轉動的進度接續下面那一層，淡入時才不會看到兩組花叢重影
// 只取花叢的轉動；淡入動畫也在同一棵樹裡，不能一起算進去
const spins = (element: Element) =>
  (element.getAnimations?.({ subtree: true }) ?? []).filter(
    (animation) => (animation as CSSAnimation).animationName === 'spin',
  );

function syncSpin(from: Element, to: Element) {
  const source = spins(from);
  spins(to).forEach((animation, index) => {
    const time = source[index]?.currentTime;
    if (time !== null && time !== undefined) animation.currentTime = time;
  });
}

// 計時頁的背景。換時段時新背景疊在舊背景上淡入，舊背景照常移動，畫面不會停格
export function PeriodScenery({
  period: dayPeriod,
  isPageBackground = false,
  ...props
}: PeriodSceneryProps) {
  // 深色模式（系統設定）不分時段一律用夜晚版
  const isDark = useDark();
  const period: DayPeriod = isDark ? 'night' : dayPeriod;
  const [layers, setLayers] = useState<DayPeriod[]>([period]);
  const container = useRef<HTMLDivElement>(null);
  usePreload();

  useEffect(() => {
    if (!isPageBackground) return undefined;
    return overrideStatusBar(SKY_TOP[period], period !== 'day');
  }, [isPageBackground, period]);

  if (layers[layers.length - 1] !== period) {
    setLayers([layers[layers.length - 1], period]);
  }

  useLayoutEffect(() => {
    const [below, above] = container.current?.children ?? [];
    if (below && above) syncSpin(below, above);
  }, [layers]);

  return (
    <div ref={container} className="absolute inset-0">
      {layers.map((layer, index) => (
        <div
          key={layer}
          data-testid="scene"
          className={`absolute inset-0 ${index > 0 ? 'animate-[fade-in_1.2s_ease-in-out_both]' : ''}`}
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) setLayers([layer]);
          }}
        >
          <Scene period={layer} {...props} />
        </div>
      ))}
    </div>
  );
}
