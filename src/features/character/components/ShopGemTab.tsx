import { useState } from 'react';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { useBuyGems } from '../hooks/useBuyGems';
import { GEM_PACKS } from '../types';
import { GemPackCard } from './GemPackCard';

const text = zhTW.shop.gem;

// 個數越多圖越豐盛
const PICTURES = { 3: 'single', 5: 'pile', 15: 'box', 30: 'double' } as const;

// 購買儲值幣（FR-SHOP-07、08）：固定四種方案。金流服務未定，目前直接入帳（暫定）
export function ShopGemTab() {
  const buy = useBuyGems();
  // 按購買先確認；requestId 在開啟確認時產生，重複按確認不會重複入帳
  const [pending, setPending] = useState<{ pack: (typeof GEM_PACKS)[number]; requestId: string }>();

  const handleConfirm = () => {
    if (!pending || buy.isPending) return;
    buy.mutate(
      { gems: pending.pack.gems, requestId: pending.requestId },
      {
        onSuccess: () => {
          setPending(undefined);
          showToast(zhTW.shop.success.title);
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-card bg-surface-hover px-4 py-2 text-small">{text.placeholderNote}</p>
      <ul className="grid auto-rows-[12rem] grid-cols-2 gap-3">
        {GEM_PACKS.map((pack) => (
          <li key={pack.gems} className="flex">
            <GemPackCard
              gems={pack.gems}
              priceLabel={text.priceTwd(pack.amountTwd)}
              picture={PICTURES[pack.gems]}
              isPending={false}
              onBuy={() => {
                buy.reset();
                setPending({ pack, requestId: crypto.randomUUID() });
              }}
            />
          </li>
        ))}
      </ul>
      <Dialog
        isOpen={pending !== undefined}
        title={text.confirm.title}
        description={
          pending && `${text.pack(pending.pack.gems)}（${text.priceTwd(pending.pack.amountTwd)}）`
        }
        onClose={() => setPending(undefined)}
      >
        <Button size="dialog" variant="white" onClick={() => setPending(undefined)}>
          {text.confirm.cancel}
        </Button>
        <Button size="dialog" disabled={buy.isPending} onClick={handleConfirm}>
          {buy.isPending ? text.buying : text.confirm.confirm}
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
