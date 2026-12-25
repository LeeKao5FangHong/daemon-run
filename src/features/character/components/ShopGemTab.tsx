import { useState } from 'react';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { zhTW } from '@/locales/zh-TW';

import { useBuyGems } from '../hooks/useBuyGems';
import { GEM_PACKS, type GemPack } from '../types';
import { GemPackCard } from './GemPackCard';

const text = zhTW.shop.gem;

// 購買鹹酥雞（FR-SHOP-07）：五種方案，確認後建立訂單並前往綠界付款頁（第一版只開信用卡）
export function ShopGemTab() {
  const buy = useBuyGems();
  const [selected, setSelected] = useState<(typeof GEM_PACKS)[number]>();

  const handleConfirm = () => {
    if (!selected || buy.isPending) return;
    buy.mutate({ gems: selected.gems });
  };

  const open = (gems: GemPack) => {
    buy.reset();
    setSelected(GEM_PACKS.find((pack) => pack.gems === gems));
  };

  // 送出表單後瀏覽器會離開這頁；成功時保持「處理中」，避免再按一次
  const isSubmitting = buy.isPending || buy.isSuccess;

  return (
    <div className="flex flex-col gap-4">
      <ul className="grid auto-rows-[12rem] grid-cols-2 gap-3">
        {GEM_PACKS.map((pack) => (
          <li key={pack.gems} className="flex">
            <GemPackCard
              gems={pack.gems}
              amountTwd={pack.amountTwd}
              isPending={false}
              onBuy={open}
            />
          </li>
        ))}
      </ul>
      <Dialog
        isOpen={selected !== undefined}
        title={text.confirm.title}
        description={
          selected && `${text.pack(selected.gems)}（${text.priceTwd(selected.amountTwd)}）`
        }
        onClose={() => setSelected(undefined)}
      >
        <Button size="dialog" variant="white" onClick={() => setSelected(undefined)}>
          {text.confirm.cancel}
        </Button>
        <Button size="dialog" disabled={isSubmitting} onClick={handleConfirm}>
          {isSubmitting ? text.buying : text.confirm.confirm}
        </Button>
        {buy.isError && (
          <p role="alert" className="w-full text-body font-bold text-error">
            {text.failed}
          </p>
        )}
      </Dialog>
    </div>
  );
}
