// 瀏覽器分頁那種「文件夾」效果：目前的分頁和下方內容框連成一體（兩側有內凹的圓弧接到內容框的上緣線），
// 其他分頁縮低、顏色退後。外層版面的間距是 gap-5，分頁列用負的下邊距貼到內容框上，並蓋住內容框的上緣線
export const TABLIST_CLASS = 'relative z-10 -mb-5.5 flex items-end';

const FILLET =
  'before:absolute before:bottom-0 before:size-3 after:absolute after:bottom-0 after:size-3';
// 圓弧：圓心在角落，半徑 10 到 12 px 是框線，外側（靠近分頁與內容框的那一側）填內容框的底色。
// 底色有白（商店）與米白（角色衣櫃）兩種，class 要寫完整字串 Tailwind 才掃得到
const FILLETS = {
  surface: {
    left: "before:-left-3 before:content-[''] before:bg-[radial-gradient(circle_at_0_0,transparent_10px,var(--color-primary)_10px_12px,var(--color-surface)_12px)]",
    right:
      "after:-right-3 after:content-[''] after:bg-[radial-gradient(circle_at_100%_0,transparent_10px,var(--color-primary)_10px_12px,var(--color-surface)_12px)]",
  },
  cream: {
    left: "before:-left-3 before:content-[''] before:bg-[radial-gradient(circle_at_0_0,transparent_10px,var(--color-primary)_10px_12px,var(--color-cream)_12px)]",
    right:
      "after:-right-3 after:content-[''] after:bg-[radial-gradient(circle_at_100%_0,transparent_10px,var(--color-primary)_10px_12px,var(--color-cream)_12px)]",
  },
};

export type TabTone = 'surface' | 'cream';

export const tabClass = (isSelected: boolean, tone: TabTone = 'surface') =>
  `relative min-w-0 flex-1 outline-none cursor-pointer rounded-t-card border-2 border-b-0 border-primary px-2 text-button font-bold ${
    isSelected
      ? `z-10 min-h-12 pb-0.5 ${tone === 'cream' ? 'bg-cream' : 'bg-surface'} ${FILLET} ${FILLETS[tone].left} ${FILLETS[tone].right} first:before:hidden last:after:hidden`
      : `mt-1.5 min-h-10.5 text-primary/50 ${tone === 'cream' ? 'bg-cream/50 hover:bg-cream/75' : 'bg-surface/50 hover:bg-surface/75'}`
  }`;

// 分頁排滿整列，最左與最右的分頁邊線一定和內容框的左右邊線在同一條直線上，所以內容框上方兩個角不做圓角
export const TABPANEL_CLASS =
  'rounded-t-none rounded-b-card border-2 border-primary bg-surface p-3 pt-4';
export const TABPANEL_CREAM_CLASS =
  'rounded-t-none rounded-b-card border-2 border-primary bg-cream p-3 pt-4';
