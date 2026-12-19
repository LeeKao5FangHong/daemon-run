import nightBlades from '@/assets/scenery/grass-blades-night.svg';
import nightBush from '@/assets/scenery/flower-bush-night.svg';
import nightGrass from '@/assets/scenery/ground-grass-night.svg';
import nightMountain from '@/assets/scenery/mountain-night.svg';
import nightSand from '@/assets/scenery/ground-walk-night.svg';
import morningBlades from '@/assets/scenery/grass-blades-morning.svg';
import morningBush from '@/assets/scenery/flower-bush-morning.svg';
import morningGrass from '@/assets/scenery/ground-grass-morning.svg';
import grassFlowers from '@/assets/scenery/grass-flowers.svg';
import morningMountain from '@/assets/scenery/mountain-morning.svg';
import morningSand from '@/assets/scenery/ground-walk-morning.svg';

import { useDark } from '@/lib/theme';

import { FLOWER_SPRITE_WIDTH, FLOWERS, scatterMeadow, type MeadowItem } from './meadowScatter';

type Item = {
  src: string;
  style: {
    left: string;
    top: string;
    width: string;
    filter?: string;
    translate?: string;
    scale?: number;
  };
};

export type SceneryAssets = {
  mountain: string;
  bush: string;
  sand: string;
  grass: string;
  blades: string;
};

const MORNING: SceneryAssets = {
  mountain: morningMountain,
  bush: morningBush,
  sand: morningSand,
  grass: morningGrass,
  blades: morningBlades,
};

const NIGHT: SceneryAssets = {
  mountain: nightMountain,
  bush: nightBush,
  sand: nightSand,
  grass: nightGrass,
  blades: nightBlades,
};

type Layout = {
  // 版面區塊的比例，貼齊畫面底部
  boxClass: string;
  hills: Item[];
  // 花叢整圈的位置與大小
  ringClass: string;
  bushClass: string;
  bushCount: number;
  // 草地上的小花與草葉繞著花叢整圈的圓心轉；圓心以區塊百分比表示
  meadowOrigin: string;
  meadow: MeadowItem[];
  // 一朵花每 1 個素材座標、一叢草的寬度，各佔區塊寬的百分比
  flowerUnit: number;
  bladeWidth: number;
  // 步道、草地、草地上的小花與草葉，由後到前
  ground: Item[];
};

// 圓心與半徑用各版面的設計尺寸表示；外圈半徑留在草地範圍內
const MOBILE_MEADOW = scatterMeadow({
  width: 924,
  height: 700,
  centerX: 466,
  centerY: 958,
  minRadius: 160,
  maxRadius: 360,
  count: 66,
  gap: 54,
});
const DESKTOP_MEADOW = scatterMeadow({
  width: 2000,
  height: 1125,
  centerX: 1000,
  centerY: 1704,
  minRadius: 430,
  maxRadius: 725,
  count: 90,
  gap: 100,
});

// 手機版：位置以寬 924、高 700 的底部區塊換算成百分比
const mobileLayout = ({ mountain, sand, grass }: SceneryAssets): Layout => ({
  // 寬度 480 px 以內貼齊畫面；再寬就隨視窗等比放大，到電腦版斷點（1024 px）時約 960 px，跟電腦版的地板差不多大
  boxClass: 'mx-auto aspect-[924/700] w-[min(100%,calc(30rem+(100vw-30rem)*0.882))] lg:hidden',
  // 放大後左右超出畫面
  hills: [{ src: mountain, style: { left: '-77.5%', top: '36%', width: '255%' } }],
  ringClass: 'top-[64%] left-[-4.76%] w-[110.39%]',
  bushClass: 'w-[29.41%]',
  bushCount: 9,
  meadowOrigin: '50.44% 136.9%',
  meadow: MOBILE_MEADOW,
  flowerUnit: 0.053,
  bladeWidth: 6.1,
  ground: [
    { src: sand, style: { left: '0.11%', top: '76.00%', width: '100.65%' } },
    { src: grass, style: { left: '6.60%', top: '84.14%', width: '87.66%' } },
  ],
});

// 網頁版：位置以寬 2000、高 1125（16:9）換算成百分比
const desktopLayout = ({ sand, grass }: SceneryAssets): Layout => ({
  boxClass: 'hidden aspect-video lg:block',
  // 山要對齊畫面上的按鈕，不放在這個區塊裡（見下方）
  hills: [],
  ringClass: 'top-[63.02%] left-[0.25%] w-[99.5%]',
  bushClass: 'w-[11.86%]',
  bushCount: 21,
  meadowOrigin: '49.99% 151.5%',
  meadow: DESKTOP_MEADOW,
  flowerUnit: 0.048,
  bladeWidth: 2.8,
  ground: [
    { src: sand, style: { left: '2.85%', top: '74.67%', width: '94.30%' } },
    { src: grass, style: { left: '9.15%', top: '85.51%', width: '81.70%' } },
  ],
});

const renderItem = ({ src, style }: Item) => (
  <img key={style.left} src={src} alt="" style={style} className="absolute max-w-none" />
);

// 滿版地景，首頁、選擇運動與計時頁共用（雲由外層的 HeaderScenery 提供）。預設用早晨版素材，深色模式用夜晚版
export function LandscapeScenery({
  assets: givenAssets,
  lift = 0,
  mountainRaise = 0,
  mobileMountainScale = 1,
  mobileMountainShift = 0,
  flowerDrop = 0,
  grassBrightness = 1,
  flowerScale = 1,
  floorClass = '',
  sceneWidth,
  bushSpinSeconds = 150,
  isBushStill = false,
}: {
  assets?: SceneryAssets;
  // 地板與山從最底往上移幾 px；下緣的缺口由超出區塊的地面圖補滿
  lift?: number;
  // 只有山再往上加高幾 px
  mountainRaise?: number;
  // 手機、平板版的山放大倍率；以地面線為中心放大，山腳留在原處、山頭變高
  mobileMountainScale?: number;
  // 手機、平板版的山往右移幾 px
  mobileMountainShift?: number;
  // 草地上的小花往下移幾 px（不含轉動的花叢）
  flowerDrop?: number;
  // 中間草地的亮度倍率
  grassBrightness?: number;
  // 草地上小花的放大倍率
  flowerScale?: number;
  // 放大地板（步道、草地與外圍花叢一起，以步道頂端為中心）用的 scale class
  floorClass?: string;
  // 手機、平板版的山與地板固定寬幾 px、置中貼底（鏡頭對著中心：畫面寬窄只改變看到的範圍，不縮放）。沒給就隨寬度等比放大
  sceneWidth?: number;
  /** 花叢、草葉與小花轉一圈的秒數，越小越快 */
  bushSpinSeconds?: number;
  /** 花叢、草葉與小花停在原地 */
  isBushStill?: boolean;
}) {
  // 深色模式（系統設定）的背景全部換成夜晚版；外層指定素材時（計時頁依時段）照外層的
  const isDark = useDark();
  const assets = givenAssets ?? (isDark ? NIGHT : MORNING);

  // 步道與草地（前兩項）要和花叢一起放大，小花與草葉另外畫
  const renderGround = (layout: Layout, from: number, to?: number) =>
    layout.ground
      .slice(from, to)
      .map((item) =>
        renderItem(
          item.src === assets.grass
            ? { ...item, style: { ...item.style, filter: `brightness(${grassBrightness})` } }
            : item,
        ),
      );

  // 單一朵花從 grass-flowers.svg 裁出來；草叢直接用草葉圖
  const renderMeadow = (layout: Layout, item: MeadowItem, index: number) => {
    const place = { left: `${item.left}%`, top: `${item.top}%`, rotate: `${item.angle}deg` };
    if (item.flower === null) {
      return (
        <img
          key={index}
          src={assets.blades}
          alt=""
          style={{ ...place, width: `${layout.bladeWidth}%` }}
          className="absolute max-w-none -translate-1/2"
        />
      );
    }
    const { x, y, box } = FLOWERS[item.flower];
    return (
      <span
        key={index}
        style={{ ...place, width: `${box * layout.flowerUnit * flowerScale}%` }}
        className="absolute aspect-square -translate-1/2 overflow-hidden"
      >
        <img
          src={grassFlowers}
          alt=""
          style={{
            width: `${(FLOWER_SPRITE_WIDTH / box) * 100}%`,
            left: `${(0.5 - x / box) * 100}%`,
            top: `${(0.5 - y / box) * 100}%`,
          }}
          className="absolute max-w-none"
        />
      </span>
    );
  };

  // 固定寬度時，山、地板與草地小花改用同比例、水平置中的區塊；電腦版（第二個版面）不受影響
  const sceneBox = (layoutIndex: number) =>
    layoutIndex === 0 && sceneWidth !== undefined
      ? {
          bottom: 0,
          left: `calc(50% - ${sceneWidth}px / 2)`,
          width: `${sceneWidth}px`,
          aspectRatio: '924 / 700',
        }
      : { inset: 0 };

  const spin = {
    animationDuration: `${bushSpinSeconds}s`,
    animationPlayState: isBushStill ? 'paused' : 'running',
  } as const;

  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
      {/* 網頁版的山：最高點在「通知設定」按鈕下緣再往下 20px。內容垂直置中，按鈕下緣固定在中線下 22px */}
      <img
        src={assets.mountain}
        alt=""
        style={{ marginTop: -(lift + mountainRaise) }}
        className="absolute top-[calc(50%+42px)] left-[-25%] hidden w-[150%] max-w-none lg:block"
      />
      {[mobileLayout(assets), desktopLayout(assets)].map((layout, layoutIndex) => (
        <div
          key={layout.boxClass}
          style={{ bottom: lift }}
          className={`absolute inset-x-0 w-full ${layout.boxClass}`}
        >
          <div
            className="absolute"
            style={{
              ...sceneBox(layoutIndex),
              translate: `${mobileMountainShift}px ${-mountainRaise}px`,
              scale: mobileMountainScale,
              transformOrigin: '50% 76%',
            }}
          >
            {layout.hills.map(renderItem)}
          </div>
          {/* 步道是橢圓（寬高比 1911:1750）：把轉動中的正圓壓扁成同樣比例，花叢才會一路貼著邊緣。
              花叢沿著步道邊緣排列，整圈順時鐘緩慢移動，墊在步道與草地下面 */}
          <div
            className={`absolute ${floorClass}`}
            style={{
              ...sceneBox(layoutIndex),
              transformOrigin: `50% ${layout.ground[0].style.top}`,
            }}
          >
            <div className={`absolute aspect-square scale-y-[0.916] ${layout.ringClass}`}>
              <div className="size-full animate-spin motion-reduce:animate-none" style={spin}>
                {Array.from({ length: layout.bushCount }, (_, index) => (
                  <div
                    key={index}
                    style={{ rotate: `${(index * 360) / layout.bushCount}deg` }}
                    className="absolute inset-0"
                  >
                    <img
                      src={assets.bush}
                      alt=""
                      className={`absolute top-0 left-1/2 max-w-none -translate-1/2 ${layout.bushClass}`}
                    />
                  </div>
                ))}
              </div>
            </div>
            {renderGround(layout, 0, 2)}
          </div>
          {/* 草葉與小花跟花叢同速轉動；外層負責整片往下移 */}
          <div
            className="absolute"
            style={{ ...sceneBox(layoutIndex), translate: `0 ${flowerDrop}px` }}
          >
            <div
              data-testid="meadow"
              className="absolute inset-0 animate-spin motion-reduce:animate-none"
              style={{ transformOrigin: layout.meadowOrigin, ...spin }}
            >
              {layout.meadow.map((item, index) => renderMeadow(layout, item, index))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
