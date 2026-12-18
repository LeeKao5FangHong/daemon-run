import { useId, useState } from 'react';

import { zhTW } from '@/locales/zh-TW';

const text = zhTW.character.wardrobe;

export type TryOnEntry = {
  // 分頁（顏色、面飾、帽子、配件），取消試穿時用
  key: string;
  name: string;
};

// 試穿中的物品：疊在預覽場景最下緣，長得像只有一頁的分頁（標題「試穿中」，不能切換），
// 分頁下面從左到右放試穿物品的名稱，名稱左邊的 X 取消這一件
export function TryOnLabels({
  entries,
  onRemove,
}: {
  entries: readonly TryOnEntry[];
  onRemove: (key: string) => void;
}) {
  const [isCollapsed, setCollapsed] = useState(false);
  const listId = useId();
  if (entries.length === 0) return null;
  return (
    // 整塊卡片大小不變，收合時只是整個往下平移，超出展示區的部分被展示區的 overflow-hidden 裁掉；
    // 分頁固定 h-7（1.75rem），所以平移「整塊高度 − 分頁高度」剛好只露出分頁
    <section
      aria-label={text.tryingOn}
      className={`absolute inset-x-0 bottom-0 z-20 px-3 transition-transform duration-300 ease-in-out motion-reduce:transition-none ${
        isCollapsed ? 'translate-y-[calc(100%-1.75rem+1px)]' : ''
      }`}
    >
      <h2 className="m-0 w-24">
        <button
          type="button"
          aria-expanded={!isCollapsed}
          aria-controls={listId}
          onClick={() => setCollapsed((previous) => !previous)}
          className="relative z-10 -mb-0.5 outline-none block h-7 w-24 cursor-pointer rounded-t-card border-2 border-b-0 border-primary bg-cream px-0 pt-0.5 pb-2 text-small font-bold"
        >
          {text.tryingOn}
        </button>
      </h2>
      <ul
        id={listId}
        inert={isCollapsed}
        className={`flex flex-wrap items-center gap-x-2 gap-y-1 rounded-tr-card border-2 border-b-0 border-primary bg-cream px-3 py-1.5 [clip-path:polygon(0_0,2px_0,2px_2px,5.875rem_2px,5.875rem_0,100%_0,100%_100%,0_100%)] ${
          // 收合滑完之後整條隱藏，不會有任何邊線露在分頁下面
          isCollapsed ? 'invisible delay-300' : ''
        } transition-[visibility] duration-0`}
      >
        {entries.map((entry) => (
          <li
            key={entry.key}
            className="flex items-center gap-1 rounded-full border-2 border-primary py-0.5 pr-3 pl-1 text-small font-bold"
          >
            <button
              type="button"
              aria-label={text.removeTryOn(entry.name)}
              onClick={() => onRemove(entry.key)}
              className="focus-ring flex size-6 cursor-pointer items-center justify-center rounded-full text-body leading-none hover:bg-surface-hover"
            >
              <span aria-hidden="true">×</span>
            </button>
            {entry.name}
          </li>
        ))}
      </ul>
    </section>
  );
}
