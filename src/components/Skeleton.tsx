type SkeletonProps = {
  // 用 class 指定尺寸與圓角
  className?: string;
  // 一道亮光由左掃到右（目前只有運動紀錄列表用）；沒開就是整塊一起淡入淡出
  shimmer?: boolean;
};

export function Skeleton({ className = 'h-4 rounded-full', shimmer = false }: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={`block w-full ${
        shimmer ? 'skeleton-shimmer' : 'bg-line motion-safe:animate-pulse'
      } ${className}`}
    />
  );
}
