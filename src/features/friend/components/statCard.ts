// 展示區的版面看「卡片區自己的寬度」（容器查詢），不看螢幕寬度：
// 卡片區寬度達到電腦版視窗的寬度（540px 以上）就用電腦版的展示方式，否則用窄版。
export const WIDE_CARDS = '@min-[540px]';

// 數值卡片（服飾數量、徽章持有數、累積運動日）：
// 窄版是占兩格寬的一行字（標題靠左、數字靠右），寬版是直排的小方卡
export const STAT_CARD_CLASS =
  'col-span-2 flex min-w-0 flex-row items-center justify-between gap-3 rounded-card border-2 border-line bg-surface px-4 py-3 text-left @min-[540px]:col-span-1 @min-[540px]:min-h-28 @min-[540px]:flex-col @min-[540px]:justify-center @min-[540px]:gap-1 @min-[540px]:p-3 @min-[540px]:text-center';
