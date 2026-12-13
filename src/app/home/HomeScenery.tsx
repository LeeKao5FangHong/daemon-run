import blades from '@/assets/scenery/grass-blades-morning.svg';
import bush from '@/assets/scenery/flower-bush-morning.svg';
import grass from '@/assets/scenery/ground-grass-morning.svg';
import grassFlowers from '@/assets/scenery/grass-flowers.svg';
import mountain from '@/assets/scenery/mountain.svg';
import sand from '@/assets/scenery/ground-walk-morning.svg';

type Item = { src: string; style: { left: string; top: string; width: string } };

type Layout = {
  // 版面區塊的比例，貼齊畫面底部
  boxClass: string;
  hills: Item[];
  // 花叢整圈的位置與大小
  ringClass: string;
  bushClass: string;
  bushCount: number;
  // 步道、草地、草地上的小花與草葉，由後到前
  ground: Item[];
};

// 手機版：位置以寬 924、高 700 的底部區塊換算成百分比
const MOBILE: Layout = {
  // 寬度 480 px 以內貼齊畫面；再寬就隨視窗等比放大，到電腦版斷點（1024 px）時約 960 px，跟電腦版的地板差不多大
  boxClass: 'mx-auto aspect-[924/700] w-[min(100%,calc(30rem+(100vw-30rem)*0.882))] lg:hidden',
  // 放大後左右超出畫面
  hills: [{ src: mountain, style: { left: '-77.5%', top: '36%', width: '255%' } }],
  ringClass: 'top-[64%] left-[-4.76%] w-[110.39%]',
  bushClass: 'w-[29.41%]',
  bushCount: 9,
  ground: [
    { src: sand, style: { left: '0.11%', top: '76.00%', width: '100.65%' } },
    { src: grass, style: { left: '6.60%', top: '84.14%', width: '87.66%' } },
    { src: grassFlowers, style: { left: '29.87%', top: '88.57%', width: '41.13%' } },
    { src: blades, style: { left: '27.60%', top: '84.00%', width: '6.06%' } },
    { src: blades, style: { left: '70.13%', top: '90.29%', width: '6.28%' } },
  ],
};

// 網頁版：位置以寬 2000、高 1125（16:9）換算成百分比
const DESKTOP: Layout = {
  boxClass: 'hidden aspect-video lg:block',
  // 山要對齊畫面上的按鈕，不放在這個區塊裡（見下方）
  hills: [],
  ringClass: 'top-[63.02%] left-[0.25%] w-[99.5%]',
  bushClass: 'w-[11.86%]',
  bushCount: 21,
  ground: [
    { src: sand, style: { left: '2.85%', top: '74.67%', width: '94.30%' } },
    { src: grass, style: { left: '9.15%', top: '85.51%', width: '81.70%' } },
    { src: grassFlowers, style: { left: '32.60%', top: '87.10%', width: '37.00%' } },
  ],
};

const renderItem = ({ src, style }: Item) => (
  <img key={style.left} src={src} alt="" style={style} className="absolute max-w-none" />
);

// 首頁背景（雲由外層的 HeaderScenery 提供），素材都用早晨版
export function HomeScenery() {
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
      {/* 網頁版的山：最高點在「通知設定」按鈕下緣再往下 20px。內容垂直置中，按鈕下緣固定在中線下 22px */}
      <img
        src={mountain}
        alt=""
        className="absolute top-[calc(50%+42px)] left-[-25%] hidden w-[150%] max-w-none lg:block"
      />
      {[MOBILE, DESKTOP].map((layout) => (
        <div
          key={layout.boxClass}
          className={`absolute inset-x-0 bottom-0 w-full ${layout.boxClass}`}
        >
          {layout.hills.map(renderItem)}
          {/* 步道是橢圓（寬高比 1911:1750）：把轉動中的正圓壓扁成同樣比例，花叢才會一路貼著邊緣。
              花叢沿著步道邊緣排列，整圈順時鐘緩慢移動，墊在步道與草地下面 */}
          <div className={`absolute aspect-square scale-y-[0.916] ${layout.ringClass}`}>
            <div className="size-full animate-spin [animation-duration:150s] motion-reduce:animate-none">
              {Array.from({ length: layout.bushCount }, (_, index) => (
                <div
                  key={index}
                  style={{ rotate: `${(index * 360) / layout.bushCount}deg` }}
                  className="absolute inset-0"
                >
                  <img
                    src={bush}
                    alt=""
                    className={`absolute top-0 left-1/2 max-w-none -translate-1/2 ${layout.bushClass}`}
                  />
                </div>
              ))}
            </div>
          </div>
          {layout.ground.map(renderItem)}
        </div>
      ))}
    </div>
  );
}
