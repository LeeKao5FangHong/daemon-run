import { zhTW } from '@/locales/zh-TW';

import { useCharacterLook } from '../hooks/useCharacterLook';
import { useShopItems } from '../hooks/useShopItems';
import { AccessoryThumb } from './AccessoryThumb';

type WornLook = {
  faceId: string | null;
  hatId: string | null;
  accessoryId: string | null;
  sockId: string | null;
  specialId: string | null;
};

// 好友系統「角色展示」最多顯示的物品數
const MAX_ITEMS = 5;

const tabs = zhTW.character.wardrobe.tabs;

// 穿戴中的物品卡片圖，從左到右排；沒穿的分類不顯示（不留空卡）。
// look 沒給就是自己目前的造型；別人的造型由好友資料帶來
export function WornItems({ look }: { look?: WornLook }) {
  const own = useCharacterLook({ isEnabled: look === undefined });
  const accessories = useShopItems().data;
  const source = look ?? own.data;
  if (!source || !accessories) return null;

  const slots = [
    { key: 'face', label: tabs.face, id: source.faceId },
    { key: 'hat', label: tabs.hat, id: source.hatId },
    { key: 'accessory', label: tabs.accessory, id: source.accessoryId },
    { key: 'sock', label: tabs.sock, id: source.sockId },
    { key: 'special', label: tabs.special, id: source.specialId },
  ];
  const worn = slots
    .flatMap((slot) => {
      const item = accessories.find((entry) => entry.id === slot.id);
      return item ? [{ ...slot, item }] : [];
    })
    .slice(0, MAX_ITEMS);

  if (worn.length === 0)
    return <p className="text-small text-muted">{zhTW.character.notWearing}</p>;
  // 窄版（卡片區寬度小於 540px）：三、二兩行（每張一樣大、置中）；寬版（和電腦版視窗同寬）一排
  return (
    <ul className="flex w-full flex-wrap items-start justify-center gap-1 @min-[540px]:flex-nowrap">
      {worn.map(({ key, label, item }) => (
        <li
          key={key}
          className="flex w-[calc((100%-0.5rem)/3)] min-w-0 flex-none @min-[540px]:w-[calc((100%-1rem)/5)] flex-col items-center gap-0.5 rounded-card border-2 border-line bg-surface p-2 text-center"
        >
          <AccessoryThumb
            accessoryId={item.id}
            className="mx-auto my-1 aspect-square h-auto w-4/5 object-contain"
          />
          <span className="w-full truncate text-[0.625rem] text-muted">{label}</span>
          <span className="w-full truncate text-[0.7rem] leading-tight font-bold">{item.name}</span>
        </li>
      ))}
    </ul>
  );
}
