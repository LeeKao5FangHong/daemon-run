import { use, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';

import { useBgm } from '@/hooks/useBgm';
import { DialogFrameContext } from '@/components/dialogFrame';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { SceneryPageFrame } from '@/components/SceneryPageFrame';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { useExchangeGems } from '../hooks/useExchangeGems';
import { usePurchaseItem } from '../hooks/usePurchaseItem';
import { useColors, useShopItems } from '../hooks/useShopItems';
import { useWallet } from '../hooks/useWallet';
import type { AccessoryEntry } from '../types';
import { ExchangeModal } from './ExchangeModal';
import { TABLIST_CLASS, tabClass, TABPANEL_CLASS } from './folderTab';
import { PurchaseConfirmModal } from './PurchaseConfirmModal';
import { ShopGemTab } from './ShopGemTab';
import { ShopOutfitTab } from './ShopOutfitTab';
import { WalletBar } from './WalletBar';

const text = zhTW.shop;

type ShopTab = 'outfit' | 'gem';
// 畫面由左到右：購買儲值幣、購買服飾（預設選取的是靠右的購買服飾）
const TABS: readonly ShopTab[] = ['gem', 'outfit'];

// 商店（FR-SHOP-01..08）：頂端是餘額，兩個分頁「購買服飾」「購買儲值幣」
export function ShopPage() {
  useBgm('shop');
  const [params, setParams] = useSearchParams();
  const wallet = useWallet();
  // 電腦版視窗：餘額放在標題列、關閉鈕的左邊；一般頁面放在內容最上方
  const isInDialog = use(DialogFrameContext) !== null;
  const items = useShopItems();
  const colors = useColors();
  const purchase = usePurchaseItem();
  const [selected, setSelected] = useState<AccessoryEntry | null>(null);
  // 每次開啟確認視窗產生一個請求識別碼：重送同一個請求只扣款一次（NFR-SHOP-02）
  const requestId = useRef('');
  const isSubmitting = useRef(false);

  const exchange = useExchangeGems();
  const [isExchanging, setExchanging] = useState(false);

  const openExchange = () => {
    requestId.current = crypto.randomUUID();
    exchange.reset();
    setExchanging(true);
  };

  const confirmExchange = (gems: number) => {
    if (isSubmitting.current) return;
    isSubmitting.current = true;
    exchange.mutate(
      { gems, requestId: requestId.current },
      {
        onSuccess: () => {
          showToast(text.exchange.success);
          setExchanging(false);
        },
        onSettled: () => {
          isSubmitting.current = false;
        },
      },
    );
  };

  const tab: ShopTab = params.get('tab') === 'gem' ? 'gem' : 'outfit';
  const setTab = (next: ShopTab) => setParams({ tab: next }, { replace: true });

  const open = (item: AccessoryEntry) => {
    requestId.current = crypto.randomUUID();
    purchase.reset();
    setSelected(item);
  };

  const confirm = () => {
    // 連按兩次確認只送出一次
    if (!selected || isSubmitting.current) return;
    isSubmitting.current = true;
    purchase.mutate(
      { accessoryId: selected.id, requestId: requestId.current },
      {
        onSuccess: () => {
          showToast(text.success.title);
          setSelected(null);
        },
        onSettled: () => {
          isSubmitting.current = false;
        },
      },
    );
  };

  let body;
  if (wallet.isError || items.isError || colors.isError) {
    body = (
      <ErrorState
        title={text.loadFailedTitle}
        onRetry={() => {
          void wallet.refetch();
          void items.refetch();
          void colors.refetch();
        }}
      />
    );
  } else if (!wallet.data || !items.data || !colors.data) {
    body = <LoadingState heightClass="min-h-[50dvh]" />;
  } else {
    body = (
      <div className="flex flex-col gap-5">
        {!isInDialog && (
          <WalletBar
            wallet={wallet.data}
            onAddGems={() => setTab('gem')}
            onAddCoins={openExchange}
          />
        )}
        <div role="tablist" aria-label={text.tabsLabel} className={TABLIST_CLASS}>
          {TABS.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              id={`shop-tab-${key}`}
              aria-selected={key === tab}
              aria-controls="shop-panel"
              onClick={() => setTab(key)}
              className={tabClass(key === tab)}
            >
              {text.tabs[key]}
            </button>
          ))}
        </div>
        <div
          role="tabpanel"
          id="shop-panel"
          aria-labelledby={`shop-tab-${tab}`}
          // 兩個分頁的內容框同高，切換時版面不跳動
          className={`${TABPANEL_CLASS} h-[32.5rem] overflow-y-auto max-lg:h-[35.25rem]`}
        >
          {tab === 'outfit' ? (
            <ShopOutfitTab items={items.data} colors={colors.data} onBuy={open} />
          ) : (
            <ShopGemTab />
          )}
        </div>
        {isExchanging && (
          <ExchangeModal
            gemBalance={wallet.data.gemBalance}
            isPending={exchange.isPending}
            isError={exchange.isError}
            onConfirm={confirmExchange}
            onCancel={() => setExchanging(false)}
          />
        )}
        <PurchaseConfirmModal
          item={selected}
          wallet={wallet.data}
          isPending={purchase.isPending}
          isError={purchase.isError}
          onConfirm={confirm}
          onCancel={() => setSelected(null)}
          onGoBuyGems={() => {
            setSelected(null);
            setTab('gem');
          }}
        />
      </div>
    );
  }

  return (
    <SceneryPageFrame
      title={text.title}
      backFallback="/character"
      isCard
      isCentered
      isCreamInDialog
      action={
        isInDialog && wallet.data ? (
          <WalletBar
            wallet={wallet.data}
            onAddGems={() => setTab('gem')}
            onAddCoins={openExchange}
          />
        ) : undefined
      }
    >
      {body}
    </SceneryPageFrame>
  );
}
