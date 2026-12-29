import { use, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';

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
import { readShopLinkState } from '../shopLink';
import type { AccessoryEntry, ColorEntry } from '../types';
import { ExchangeModal } from './ExchangeModal';
import { TABLIST_CLASS, tabClass, TABPANEL_CLASS } from './folderTab';
import { PurchaseConfirmModal } from './PurchaseConfirmModal';
import { ShopGemTab } from './ShopGemTab';
import { ShopOutfitTab } from './ShopOutfitTab';
import { WalletBar } from './WalletBar';

const text = zhTW.shop;

// 購買鹹酥雞（#216）已上線
type ShopTab = 'gem' | 'outfit';
// 畫面由左到右：購買鹹酥雞、購買服飾（預設選取的是靠右的購買服飾）
const TABS: readonly ShopTab[] = ['gem', 'outfit'];

// 分頁放在網址的 tab 參數：從綠界付款頁回來時直接回到購買鹹酥雞（design.md「返回商店的網址與結果區分」）
const tabOf = (value: string | null): ShopTab => (value === 'gem' ? 'gem' : 'outfit');

// 商店（FR-SHOP-01..08）：頂端是餘額，兩個分頁「購買服飾」「購買鹹酥雞」；鹹酥雞旁的「+」進入購買鹹酥雞、荷包蛋旁的「+」用鹹酥雞換荷包蛋
export function ShopPage() {
  useBgm('shop');
  const [params, setParams] = useSearchParams();
  const wallet = useWallet();
  // 電腦版視窗：餘額放在標題列、關閉鈕的左邊；一般頁面放在內容最上方
  const isInDialog = use(DialogFrameContext) !== null;
  const items = useShopItems();
  const colors = useColors();
  const purchase = usePurchaseItem();
  // 開著購買視窗的商品，與這次開啟產生的請求識別碼：重送同一個請求只扣款一次（NFR-SHOP-02）
  const [opened, setOpened] = useState<{
    item: AccessoryEntry | ColorEntry;
    requestId: string;
    // 從衣櫃直接打開的：按取消回到衣櫃原本的分頁，不用自己再點回去
    isFromWardrobe?: boolean;
  } | null>(null);
  const selected = opened?.item ?? null;
  const isSubmitting = useRef(false);
  const exchangeRequestId = useRef('');
  const isExchangeSubmitting = useRef(false);

  const exchange = useExchangeGems();
  const [isExchanging, setExchanging] = useState(false);

  const openExchange = () => {
    exchangeRequestId.current = crypto.randomUUID();
    exchange.reset();
    setExchanging(true);
  };

  const confirmExchange = (gems: number) => {
    // 連按兩次確認只送出一次
    if (isExchangeSubmitting.current) return;
    isExchangeSubmitting.current = true;
    exchange.mutate(
      { gems, requestId: exchangeRequestId.current },
      {
        onSuccess: () => {
          showToast(text.exchange.success);
          setExchanging(false);
        },
        onSettled: () => {
          isExchangeSubmitting.current = false;
        },
      },
    );
  };

  const tab = tabOf(params.get('tab'));
  // 切換分頁時一併清掉付款結果的參數（order、result）
  const selectTab = (key: ShopTab) =>
    setParams(key === 'outfit' ? {} : { tab: key }, { replace: true });

  const open = (item: AccessoryEntry | ColorEntry) => {
    purchase.reset();
    setOpened({ item, requestId: crypto.randomUUID() });
  };

  // 從角色衣櫃的「購買」「前往商店」過來：資料載入後直接打開那件商品的購買視窗（render 時判斷，
  // 同一次進入只打開一次）。打開後清掉路由 state，重新整理或之後回到這頁不會再打開
  const location = useLocation();
  const navigate = useNavigate();
  const linked = readShopLinkState(location.state);
  const [handledKey, setHandledKey] = useState<string | null>(null);
  if (linked && items.data && colors.data && handledKey !== location.key) {
    setHandledKey(location.key);
    const list: readonly (AccessoryEntry | ColorEntry)[] =
      linked.kind === 'color' ? colors.data : items.data;
    const item = list.find((entry) => entry.id === linked.id);
    if (item && !item.isOwned && item.price !== null) {
      setOpened({ item, requestId: crypto.randomUUID(), isFromWardrobe: true });
    }
  }
  const isLinkHandled = linked !== null && handledKey === location.key;
  useEffect(() => {
    if (isLinkHandled) void navigate('.', { replace: true, state: null });
  }, [isLinkHandled, navigate]);

  const confirm = () => {
    // 連按兩次確認只送出一次
    if (!opened || !selected || isSubmitting.current) return;
    isSubmitting.current = true;
    purchase.mutate(
      {
        itemKind: 'hex' in selected ? 'color' : 'accessory',
        itemId: selected.id,
        requestId: opened.requestId,
      },
      {
        onSuccess: () => {
          showToast(text.success.title);
          setOpened(null);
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
            onAddGems={() => selectTab('gem')}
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
              className={tabClass(key === tab)}
              onClick={() => selectTab(key)}
            >
              {text.tabs[key]}
            </button>
          ))}
        </div>
        <div
          role="tabpanel"
          id="shop-panel"
          aria-labelledby={`shop-tab-${tab}`}
          // 高度跟著內容走（容納目前所有內容，不再固定高度、不用捲動）
          className={TABPANEL_CLASS}
        >
          {tab === 'gem' ? (
            <ShopGemTab />
          ) : (
            <ShopOutfitTab items={items.data} colors={colors.data} onBuy={open} />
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
          onCancel={() => {
            if (opened?.isFromWardrobe) void navigate(-1);
            else setOpened(null);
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
      // 底部不留白：內容貼著頁面下緣，不會多出一段空白讓頁面能滑動
      isBottomFlush
      isEvenCardPadding
      isCreamInDialog
      action={
        isInDialog && wallet.data ? (
          <WalletBar
            wallet={wallet.data}
            onAddGems={() => selectTab('gem')}
            onAddCoins={openExchange}
          />
        ) : undefined
      }
    >
      {body}
    </SceneryPageFrame>
  );
}
