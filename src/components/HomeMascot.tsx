import mascot from '@/assets/mascot/mascot-home.svg?raw';

// 開心的臉：笑彎的眼睛、張嘴笑、腮紅。蓋掉原本的眼睛和嘴巴（index.css 的 .mascot-happy），素材檔不改
const HAPPY_FACE =
  '<g id="開心表情" fill="none" stroke="#0A3F77" stroke-width="2.8" stroke-linecap="round">' +
  '<circle cx="16" cy="45" r="7" fill="#FF9DB0" stroke="none"/>' +
  '<circle cx="57" cy="46.5" r="7" fill="#FF9DB0" stroke="none"/>' +
  '<path d="M20.5 35.5q5.5-8 11 0.5M41.5 36.5q5.5-8 11 0.5"/>' +
  // D 字形的嘴：上緣是平的
  '<path d="M28.5 44h16a8 8.5 0 0 1-16 0z" fill="#0A3F77" stroke-linejoin="round"/>' +
  '</g>';
const happyMascot = mascot.replace(/<\/svg>\s*$/, `${HAPPY_FACE}</svg>`);

// 首頁與側邊選單的吉祥物：直接放進 SVG，讓身體、臉、眼睛各自動（樣式在 index.css 的 .home-mascot）
export function HomeMascot({
  className = '',
  isHappy = false,
}: {
  className?: string;
  isHappy?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={`home-mascot [&>svg]:h-full [&>svg]:w-auto ${isHappy ? 'mascot-happy' : ''} ${className}`}
      // 內容是專案裡的素材檔，沒有外部輸入
      dangerouslySetInnerHTML={{ __html: isHappy ? happyMascot : mascot }}
    />
  );
}
