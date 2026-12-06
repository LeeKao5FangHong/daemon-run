type SkeletonProps = {
  // 用 class 指定尺寸與圓角
  className?: string;
};

export function Skeleton({ className = 'h-4 rounded-full' }: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={`block w-full bg-line motion-safe:animate-pulse ${className}`}
    />
  );
}
