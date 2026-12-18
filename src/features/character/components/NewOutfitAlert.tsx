import { BadgeNewMark } from '@/features/badge';
import { zhTW } from '@/locales/zh-TW';

// 紅色「!」圓形提示（和首頁徽章按鈕同一個元件），有還沒看過的新服裝時用。
// 放在有 relative 的元素裡；position 給「!」圓心的位置，例如 top-4 right-4（圓心離角落 16px）
export function NewOutfitAlert({
  position = 'top-4 right-4',
  sizeClass = 'size-8',
}: {
  position?: string;
  sizeClass?: string;
}) {
  return (
    <>
      <span aria-hidden="true" className={`pointer-events-none absolute ${position} z-10 size-0`}>
        <BadgeNewMark variant="alert" className={sizeClass} style={{ animationDelay: '0s' }} />
      </span>
      <span className="sr-only">{zhTW.character.hasNewOutfit}</span>
    </>
  );
}
