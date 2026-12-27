import { Link } from 'react-router';

import { CharacterIcon } from '@/components/icons/CharacterIcon';
import { ChevronRightIcon } from '@/components/icons/ChevronRightIcon';
import { ShopBagIcon } from '@/components/icons/ShopBagIcon';
import { zhTW } from '@/locales/zh-TW';

import { useNewOutfits } from '../newOutfitStore';
import { NewOutfitAlert } from './NewOutfitAlert';

const text = zhTW.character;
const BUTTON_CLASS =
  'focus-ring press-bounce flex min-h-18 w-full items-center gap-3 rounded-3xl border-2 border-primary bg-surface px-5 py-3 text-left text-ink shadow-card night:text-white';

// 「我的角色」的小芽圖示：平常葉子是透明的；有新獲得的服裝時葉子塗滿綠色（線條顏色與粗細不變），
// 圖示右上角加紅色「!」，進過角色衣櫃後恢復（比照首頁的徽章按鈕）
const FILLED = '**:fill-green';

function useHasNewOutfit() {
  return useNewOutfits().unseenIds.length > 0;
}

// 首頁的大按鈕「我的角色」，沿用原本的角色圖示（FR-CHAR-01）
export function HomeCharacterButton({ className = '' }: { className?: string }) {
  const hasNew = useHasNewOutfit();
  return (
    <Link to="/character" data-sfx="button" className={`${BUTTON_CLASS} relative ${className}`}>
      {/* 線條粗細以運動紀錄圖示為準（畫面上約 2.7px）；這個圖示的畫布較大，縮到 size-8 會變細，所以補粗 */}
      <CharacterIcon className={`size-8 **:stroke-3 ${hasNew ? FILLED : ''}`} />
      <span className="flex-1 text-title font-bold">{text.homeButton}</span>
      <ChevronRightIcon className="size-6" />
      {/* 按鈕右上角的紅色「!」，大小與位置比照首頁的徽章按鈕 */}
      {hasNew && <NewOutfitAlert position="top-4 right-4" />}
    </Link>
  );
}

// 首頁的大按鈕「商店」（FR-SHOP-01 的入口之一；暫定）
export function HomeShopButton({ className = '' }: { className?: string }) {
  return (
    <Link to="/shop" data-sfx="button" className={`${BUTTON_CLASS} ${className}`}>
      <ShopBagIcon className="size-8" />
      <span className="flex-1 text-title font-bold">{zhTW.shop.title}</span>
      <ChevronRightIcon className="size-6" />
    </Link>
  );
}

// 手機版首頁捷徑格裡的「我的角色」「商店」：和其他捷徑同樣的方塊，樣式由首頁給
const TILE_ICON = 'mx-auto mb-1 flex size-12 items-center justify-center';

export function HomeCharacterTile({ className }: { className: string }) {
  const hasNew = useHasNewOutfit();
  return (
    <Link to="/character" data-sfx="button" className={className}>
      <span className={TILE_ICON}>
        <CharacterIcon className={`size-12 ${hasNew ? FILLED : ''}`} />
      </span>
      {text.homeButton}
      {hasNew && <NewOutfitAlert />}
    </Link>
  );
}

export function HomeShopTile({ className }: { className: string }) {
  return (
    <Link to="/shop" data-sfx="button" className={className}>
      <span className={TILE_ICON}>
        <ShopBagIcon className="size-12 **:[stroke-width:1.33]" />
      </span>
      {zhTW.shop.title}
    </Link>
  );
}
