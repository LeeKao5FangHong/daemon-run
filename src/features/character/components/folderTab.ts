// 瀏覽器分頁那種「文件夾」效果：目前的分頁和下方內容框連成一體（兩側有內凹的圓弧接到內容框的上緣線），
// 其他分頁縮低、顏色與側邊框退淺；內容框上緣的水平線是實色。外層版面的間距是 gap-5，分頁列用負的下邊距貼到內容框上，並蓋住內容框的上緣線
export const TABLIST_CLASS = 'relative z-10 -mb-5.5 flex items-end';

const FILLET =
  'before:absolute before:bottom-0 before:size-3 after:absolute after:bottom-0 after:size-3';
// 圓弧：圓心在角落，半徑 10 到 12 px 是框線，外側（靠近分頁與內容框的那一側）填內容框的白底
const FILLET_LEFT =
  "before:-left-3 before:content-[''] before:bg-[radial-gradient(circle_at_0_0,transparent_10px,var(--color-primary)_10px_12px,var(--color-surface)_12px)]";
const FILLET_RIGHT =
  "after:-right-3 after:content-[''] after:bg-[radial-gradient(circle_at_100%_0,transparent_10px,var(--color-primary)_10px_12px,var(--color-surface)_12px)]";

// 最左、最右分頁沒被選取時，內容框上方的外側角做成圓角（上緣線往下彎接到左右框線）；
// 圓角外面露出的是後面那個分頁，分頁的淺色外緣往下延伸到弧線
const OUTER_CORNERS =
  "first:before:absolute first:before:-left-0.5 first:before:-bottom-3 first:before:size-3 first:before:content-[''] first:before:bg-cream first:before:bg-[radial-gradient(circle_at_100%_100%,var(--color-surface)_10px,var(--color-primary)_10px_12px,transparent_12px),linear-gradient(90deg,color-mix(in_srgb,var(--color-primary)_30%,var(--color-surface))_2px,transparent_2px)] last:after:absolute last:after:-right-0.5 last:after:-bottom-3 last:after:size-3 last:after:content-[''] last:after:bg-cream last:after:bg-[radial-gradient(circle_at_0_100%,var(--color-surface)_10px,var(--color-primary)_10px_12px,transparent_12px),linear-gradient(270deg,color-mix(in_srgb,var(--color-primary)_30%,var(--color-surface))_2px,transparent_2px)]";

// hasOuterCorners=false：分頁沒貼到面板左右邊（手機版兩側有翻頁箭頭，面板自己做圓角）時不畫外側圓角
export const tabClass = (isSelected: boolean, hasOuterCorners = true) =>
  `relative min-w-0 flex-1 outline-none cursor-pointer rounded-t-card border-2 px-2 text-button font-bold ${
    isSelected
      ? `z-10 min-h-12 border-b-0 border-primary bg-surface pb-0.5 ${FILLET} ${FILLET_LEFT} ${FILLET_RIGHT} first:before:hidden last:after:hidden`
      : `mt-1.5 min-h-10.5 border-primary/30 border-b-primary bg-surface/50 text-primary/50 hover:bg-surface/75 ${hasOuterCorners ? OUTER_CORNERS : ''}`
  }`;

// 分頁排滿整列，最左與最右的分頁邊線和內容框的左右邊線在同一條直線上；
// 內容框本身上方不做圓角，沒被選取的外側分頁用 OUTER_CORNERS 畫出圓角
export const TABPANEL_CLASS =
  'rounded-t-none rounded-b-card border-2 border-primary bg-surface p-3 pt-4';
