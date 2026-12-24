import { Mascot } from '@/components/Mascot';

// 自己的吉祥物頭像：造型來自全站的造型設定（沒給 look 就用目前的造型）
export function MyAvatar({ className = 'size-12' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-primary bg-surface ${className}`}
    >
      <Mascot pose="avatar" className="size-full object-contain" />
    </span>
  );
}
