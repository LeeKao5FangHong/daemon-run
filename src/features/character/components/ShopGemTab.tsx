import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { zhTW } from '@/locales/zh-TW';

import { useBuyGems } from '../hooks/useBuyGems';
import { useGemOrder } from '../hooks/useGemOrder';
import { useWallet } from '../hooks/useWallet';
import { clearPendingGemOrder, peekPendingGemOrder, takePendingGemOrder } from '../pendingGemOrder';
import { GEM_PACKS, type GemPack } from '../types';
import { GemPackCard } from './GemPackCard';

const text = zhTW.shop.gem;

// 從哪裡回到商店：done 是綠界付款流程結束（OrderResultURL），back 是綠界的「返回商店」，
// left 是在綠界頁按瀏覽器上一頁（網址沒有結果，靠 sessionStorage 記住的訂單）
type Returned = { orderId: string; via: 'done' | 'back' | 'left' };

// 只讀不刪：useState 的初始函式在開發模式會執行兩次，刪除放在 effect
function returnedFrom(orderId: string | null, result: string | null): Returned | undefined {
  if (orderId) return { orderId, via: result === 'back' ? 'back' : 'done' };
  const pending = peekPendingGemOrder();
  return pending ? { orderId: pending, via: 'left' } : undefined;
}

// 購買鹹酥雞（FR-SHOP-07）：五種方案，確認後建立訂單並前往綠界付款頁（第一版只開信用卡）；
// 回到商店後以彈窗說明付款結果（FR-SHOP-08）
export function ShopGemTab() {
  const buy = useBuyGems();
  const [selected, setSelected] = useState<(typeof GEM_PACKS)[number]>();
  const [searchParams, setSearchParams] = useSearchParams();
  const [returned, setReturned] = useState(() =>
    returnedFrom(searchParams.get('order'), searchParams.get('result')),
  );

  // 紀錄用過一次就刪除，之後重新整理不再跳出
  useEffect(() => clearPendingGemOrder(), []);

  // 按上一頁時瀏覽器可能直接還原離開前的畫面：重設購買狀態，並看剛送出的訂單
  const { reset } = buy;
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      reset();
      setSelected(undefined);
      const pending = takePendingGemOrder();
      if (pending) setReturned({ orderId: pending, via: 'left' });
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, [reset]);

  const handleConfirm = () => {
    if (!selected || buy.isPending) return;
    buy.mutate({ gems: selected.gems });
  };

  const open = (gems: GemPack) => {
    buy.reset();
    setSelected(GEM_PACKS.find((pack) => pack.gems === gems));
  };

  const closeResult = () => {
    setReturned(undefined);
    setSearchParams({ tab: 'gem' }, { replace: true });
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
      {returned && <PaymentResultDialog returned={returned} onClose={closeResult} />}
    </div>
  );
}

type ResultView = {
  tone: 'success' | 'pending' | 'error' | 'warning';
  title: string;
  description: string;
};

// 付款結果彈窗：購買完成、處理中（入帳後同一個彈窗換成購買完成）、付款失敗、未完成付款
function PaymentResultDialog({ returned, onClose }: { returned: Returned; onClose: () => void }) {
  const order = useGemOrder(returned.via === 'back' ? undefined : returned.orderId, {
    shouldPoll: returned.via === 'done',
  });
  const wallet = useWallet();
  const result = text.result;
  const status = order.data?.status;
  // 入帳後會重新取得餘額；取得之前快取的是舊餘額，先維持處理中，不顯示錯的數字
  const isWalletFresh =
    wallet.data !== undefined && !wallet.isFetching && wallet.dataUpdatedAt >= order.dataUpdatedAt;

  let view: ResultView | undefined;
  if (returned.via === 'back' || (returned.via === 'left' && status === 'pending')) {
    view = { tone: 'warning', ...result.notCompleted };
  } else if (status === 'paid' && order.data && wallet.data && isWalletFresh) {
    view = {
      tone: 'success',
      title: result.done.title,
      description: result.done.description(order.data.gems, wallet.data.gemBalance),
    };
  } else if (status === 'failed') {
    view = { tone: 'error', ...result.failed };
  } else if (
    (returned.via === 'done' && (status === 'pending' || order.isError)) ||
    status === 'paid'
  ) {
    // 通知還沒到不算失敗（AC-SHOP-18）；查詢失敗也先當作處理中
    view = {
      tone: 'pending',
      title: result.processing.title,
      description:
        order.isPollingStopped || order.isError
          ? result.processing.slow
          : result.processing.description,
    };
  }

  if (!view) return null;
  return (
    <Dialog
      isOpen
      tone={view.tone}
      title={view.title}
      description={<span aria-live="polite">{view.description}</span>}
      onClose={onClose}
    >
      <Button size="dialog" onClick={onClose}>
        {result.ok}
      </Button>
    </Dialog>
  );
}
