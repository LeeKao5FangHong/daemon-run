import { Skeleton } from '@/components/Skeleton';

// 與徽章卡同尺寸的骨架，載入完版面不跳動；放滿整個畫面，即使還沒有資料
const CARD_COUNT = 36;

export function BadgeSkeleton() {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(9rem,1fr))]">
      {Array.from({ length: CARD_COUNT }, (_, index) => (
        <Skeleton key={index} shimmer className="h-40 rounded-xl" />
      ))}
    </div>
  );
}
