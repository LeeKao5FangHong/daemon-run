import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import type { PopcornChickenVariant } from '@/components/PopcornChicken';
import { ApiError } from '@/lib/apiError';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { currentAppStore, type AppStoreBilling, type AppStoreProduct } from '../appStore';
import {
  AppStoreCreditPendingError,
  useAppStorePurchase,
  useRedeemPendingReceipts,
} from '../hooks/useAppStorePurchase';
import { characterKeys } from '../queryKeys';
import { GemPackCard } from './GemPackCard';

const text = zhTW.shop.gem;

// 由少到多依序換圖，五種方案時第三、四種都是一桶
const PICTURES: readonly PopcornChickenVariant[] = ['single', 'pile', 'box', 'box', 'double'];

function errorMessage(error: unknown): string {
  if (error instanceof AppStoreCreditPendingError) return text.appStore.creditPending;
  if (error instanceof ApiError && error.code === 'store_unavailable') {
    return text.appStore.unavailable;
  }
  return text.failed;
}

type AppStoreGemTabProps = {
  // 測試可以換成假的商店
  billing?: AppStoreBilling;
};

// App 版的購買鹹酥雞分頁（#241 PoC）：在 App 商店付款，不導向綠界。
// 目前是測試商店：確認視窗就是付款，確認後直接入帳（沿用之前的測試流程）
export function AppStoreGemTab({ billing = currentAppStore() }: AppStoreGemTabProps) {
  const products = useQuery({
    queryKey: characterKeys.appStoreProducts(billing.store),
    queryFn: () => billing.getProducts(),
    staleTime: Infinity,
  });
  const buy = useAppStorePurchase(billing);
  const { mutate: redeemPending } = useRedeemPendingReceipts(billing);
  const [selected, setSelected] = useState<AppStoreProduct>();
  // 已經付款、只差入帳：不能再按確認，否則會再付一次
  const isCreditPending = buy.error instanceof AppStoreCreditPendingError;

  // 上次付款完成但沒入帳的（斷線、App 被關掉），打開商店時補送
  useEffect(() => {
    redeemPending(undefined, {
      onSuccess: (gems) => {
        if (gems > 0) showToast(text.appStore.recovered(gems));
      },
    });
  }, [redeemPending]);

  const handleConfirm = () => {
    if (!selected || buy.isPending || isCreditPending) return;
    buy.mutate(selected.productId, {
      onSuccess: (result) => {
        setSelected(undefined);
        if (result) showToast(zhTW.shop.success.title);
      },
    });
  };

  if (products.isError) {
    return (
      <ErrorState title={text.appStore.productsFailed} onRetry={() => void products.refetch()} />
    );
  }
  if (!products.data) return <LoadingState heightClass="min-h-[30dvh]" />;

  return (
    <div className="flex flex-col gap-4">
      {billing.store === 'test' && (
        <p className="rounded-card bg-surface-hover px-4 py-2 text-small">
          {text.appStore.testNote}
        </p>
      )}
      <ul className="grid auto-rows-[12rem] grid-cols-2 gap-3">
        {products.data.map((product, index) => (
          <li key={product.productId} className="flex">
            <GemPackCard
              gems={product.gems}
              priceLabel={product.priceLabel}
              picture={PICTURES[Math.min(index, PICTURES.length - 1)] ?? 'single'}
              isPending={buy.isPending && selected?.productId === product.productId}
              onBuy={() => {
                buy.reset();
                setSelected(product);
              }}
            />
          </li>
        ))}
      </ul>
      <Dialog
        isOpen={selected !== undefined}
        title={text.confirm.title}
        description={selected && `${text.pack(selected.gems)}（${selected.priceLabel}）`}
        onClose={() => {
          if (!buy.isPending) setSelected(undefined);
        }}
      >
        <Button
          size="dialog"
          variant="white"
          disabled={buy.isPending}
          onClick={() => setSelected(undefined)}
        >
          {text.confirm.cancel}
        </Button>
        <Button size="dialog" disabled={buy.isPending || isCreditPending} onClick={handleConfirm}>
          {buy.isPending ? text.buying : text.confirm.confirm}
        </Button>
        {buy.isError && (
          <p role="alert" className="w-full text-body font-bold text-error">
            {errorMessage(buy.error)}
          </p>
        )}
      </Dialog>
    </div>
  );
}
