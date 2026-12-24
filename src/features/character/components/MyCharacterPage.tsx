import { useBgm } from '@/hooks/useBgm';
import { ShopBagIcon } from '@/components/icons/ShopBagIcon';
import { use } from 'react';
import { Link, useNavigate } from 'react-router';

import { Button } from '@/components/Button';
import { DialogFrameContext } from '@/components/dialogFrame';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { SceneryPageFrame } from '@/components/SceneryPageFrame';
import { cssColor } from '@/components/mascotLook';
import { zhTW } from '@/locales/zh-TW';

import { useCharacterLook } from '../hooks/useCharacterLook';
import { useColors, useShopItems } from '../hooks/useShopItems';
import { useNewOutfits } from '../newOutfitStore';
import { AccessoryThumb } from './AccessoryThumb';
import { CharacterStage } from './CharacterStage';
import { NewOutfitAlert } from './NewOutfitAlert';

const text = zhTW.character;

// 「不佩戴」的圖示（和衣櫃的不佩戴卡片同一個）
function NoneIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 44 44" className="size-10 text-muted" fill="none">
      <circle cx="22" cy="22" r="17" stroke="currentColor" strokeWidth="3" strokeDasharray="5 4" />
      <path d="M10 34L34 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

// 畫面矮到整頁（含「換角色衣櫃」按鈕）放不下時，四張卡片改排一列：只壓寬度、高度不變。
// 門檻是兩列剛好放得下的畫面高度：電腦版視窗 808px、整頁 784px
const ONE_ROW_IN_DIALOG = {
  list: 'lg:[@media(max-height:807px)]:grid-cols-4 lg:[@media(max-height:807px)]:gap-2',
  card: 'lg:[@media(max-height:807px)]:px-1',
};
const ONE_ROW_IN_PAGE = {
  list: 'lg:[@media(max-height:783px)]:grid-cols-4 lg:[@media(max-height:783px)]:gap-2',
  card: 'lg:[@media(max-height:783px)]:px-1',
};

// 我的角色（FR-CHAR-03）：穿著目前造型的吉祥物，可進入角色衣櫃；右上角有「商店」入口（FR-CHAR-02）
export function MyCharacterPage() {
  useBgm('shop');
  const navigate = useNavigate();
  // 上一頁固定是首頁（不管從衣櫃或商店回來）；電腦版視窗沒有上一頁
  const isInDialog = use(DialogFrameContext) !== null;
  const oneRow = isInDialog ? ONE_ROW_IN_DIALOG : ONE_ROW_IN_PAGE;
  const look = useCharacterLook();
  const colors = useColors();
  const accessories = useShopItems();
  const hasNewOutfit = useNewOutfits().unseenIds.length > 0;

  const isError = look.isError || colors.isError || accessories.isError;
  const isPending = !look.data || !colors.data || !accessories.data;

  let body;
  if (isError) {
    body = (
      <ErrorState
        title={text.wardrobe.loadFailedTitle}
        onRetry={() => {
          void look.refetch();
          void colors.refetch();
          void accessories.refetch();
        }}
      />
    );
  } else if (isPending) {
    body = <LoadingState heightClass="min-h-[50dvh]" />;
  } else {
    const color = colors.data.find((entry) => entry.id === look.data.colorId);
    const worn = (id: string | null) => accessories.data.find((item) => item.id === id);
    const slots = [
      { key: 'color', label: text.wardrobe.tabs.color, name: color?.name, swatch: color?.hex },
      { key: 'face', label: text.wardrobe.tabs.face, item: worn(look.data.faceId) },
      { key: 'hat', label: text.wardrobe.tabs.hat, item: worn(look.data.hatId) },
      { key: 'accessory', label: text.wardrobe.tabs.accessory, item: worn(look.data.accessoryId) },
      { key: 'sock', label: text.wardrobe.tabs.sock, item: worn(look.data.sockId) },
      { key: 'special', label: text.wardrobe.tabs.special, item: worn(look.data.specialId) },
    ];
    body = (
      <div className="flex flex-col items-center gap-6">
        <CharacterStage />
        <section aria-label={text.currentLook} className="w-full rounded-card bg-surface p-3 pt-0">
          <h2 className="flex h-10 items-center justify-center text-button">{text.currentLook}</h2>
          <ul
            className={`grid grid-cols-2 gap-3 max-lg:flex max-lg:flex-wrap max-lg:items-center max-lg:justify-center ${oneRow.list}`}
          >
            {slots.map(({ key, label, name, swatch, item }) => (
              <li
                key={key}
                className={`flex min-h-28 min-w-0 flex-col items-center justify-center gap-1.5 rounded-card border-2 border-line bg-surface p-3 text-center max-lg:w-[calc(4em+2rem)] max-lg:px-4 max-lg:break-all ${oneRow.card}`}
              >
                <span className="flex h-12 w-full items-center justify-center">
                  {swatch ? (
                    <span
                      aria-hidden="true"
                      style={{ background: cssColor(swatch) }}
                      className="size-10 rounded-full border-2 border-primary"
                    />
                  ) : item ? (
                    <AccessoryThumb accessoryId={item.id} className="h-12 w-auto max-w-full" />
                  ) : (
                    <NoneIcon />
                  )}
                </span>
                <span className="text-caption text-muted">{label}</span>
                <span className="text-small font-bold">
                  {name ?? item?.name ?? text.notWearing}
                </span>
              </li>
            ))}
          </ul>
        </section>
        <div className="relative">
          <Button size="xl" onClick={() => void navigate('/character/wardrobe')}>
            {text.openWardrobe}
          </Button>
          {/* 有新獲得的服裝：按鈕右上角出現紅色「!」，進過衣櫃後消失 */}
          {hasNewOutfit && <NewOutfitAlert position="top-1 right-2" />}
        </div>
      </div>
    );
  }

  return (
    <SceneryPageFrame
      title={text.title}
      backFallback="/"
      hasMobileActions
      isWide
      isCreamInDialog
      onBack={isInDialog ? undefined : () => void navigate('/')}
      action={
        isInDialog ? (
          <Link
            to="/shop"
            className="focus-ring press-bounce flex items-center justify-center gap-1.5 rounded-full border-2 border-primary bg-surface px-4 py-1.5 text-small font-bold"
          >
            <ShopBagIcon className="size-5" />
            {text.shopEntry}
          </Link>
        ) : undefined
      }
    >
      {body}
    </SceneryPageFrame>
  );
}
