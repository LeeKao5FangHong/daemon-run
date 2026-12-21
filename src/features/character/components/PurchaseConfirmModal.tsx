import { useState } from 'react';

import { BadgeProgressBar } from '@/components/BadgeProgressBar';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { FriedEgg } from '@/components/FriedEgg';
import { cssColor } from '@/components/mascotLook';
import { zhTW } from '@/locales/zh-TW';

import type { AccessoryEntry, ColorEntry, Wallet } from '../types';
import { unlockConditionText } from '../unlockText';
import { AccessoryThumb } from './AccessoryThumb';

const text = zhTW.shop.confirm;
const unit = zhTW.shop.currency.coin;

type PurchaseConfirmModalProps = {
  // 要購買的配件或特殊顏色；null 是關閉
  item: AccessoryEntry | ColorEntry | null;
  wallet: Wallet;
  isPending: boolean;
  isError: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

// 跟商店卡片一樣用荷包蛋圖示加數字；名稱與數值分兩行置中
function CoinRow({ label, amount }: { label: string; amount: number }) {
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="flex items-center justify-center gap-1 text-button font-bold tabular-nums">
        <FriedEgg className="size-6" />
        {amount.toLocaleString('en-US')}
        <span className="sr-only"> {unit}</span>
      </dd>
    </>
  );
}

// 購買視窗分兩步（FR-SHOP-04、05，FR-COIN-11、18）：
// 1. 物品：名稱、荷包蛋不足時的差額、目標款的條件與進度、價格；按「購買」進下一步。
//    荷包蛋不足時「購買」不能按（儲值與兌換上線前沒有其他入口）
// 2. 確認購買？：價格與購買後餘額；按「確認購買」才扣款
export function PurchaseConfirmModal({
  item,
  wallet,
  isPending,
  isError,
  onConfirm,
  onCancel,
}: PurchaseConfirmModalProps) {
  // 記住是哪一件進到確認步驟，換一件物品時自動回到第一步
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  if (!item || item.price === null) return null;

  const isConfirming = confirmingId === item.id;
  const after = wallet.coinBalance - item.price;
  const isShort = after < 0;
  const close = () => {
    setConfirmingId(null);
    onCancel();
  };
  const icon =
    'hex' in item ? (
      <span
        aria-hidden="true"
        style={{ background: cssColor(item.hex) }}
        className="block size-16 rounded-full border-2 border-primary"
      />
    ) : (
      <AccessoryThumb accessoryId={item.id} className="h-20 w-auto" />
    );
  const priceRow = (
    <dl className="mt-1 flex flex-col items-center gap-0.5">
      <CoinRow label={text.price} amount={item.price} />
    </dl>
  );

  if (isConfirming) {
    return (
      <Dialog
        isOpen
        title={text.title}
        isTitleFirst
        icon={icon}
        description={
          <div className="flex flex-col items-center gap-2">
            <p className="text-button font-bold">{item.name}</p>
            <dl className="flex flex-col items-center gap-0.5">
              <CoinRow label={text.price} amount={item.price} />
              <CoinRow label={text.balanceAfter} amount={after} />
            </dl>
            {isError && (
              <p role="alert" className="font-bold text-error">
                {text.failed}
              </p>
            )}
          </div>
        }
        onClose={close}
      >
        <Button size="dialog" variant="white" onClick={close}>
          {text.cancel}
        </Button>
        <Button size="dialog" variant="primary" disabled={isPending} onClick={onConfirm}>
          {isPending ? text.buying : text.confirm}
        </Button>
      </Dialog>
    );
  }

  const rule = item.unlockRule;
  return (
    <Dialog
      isOpen
      title={item.name}
      icon={icon}
      description={
        <>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-left">
            {isShort && (
              <dd role="alert" className="col-span-2 text-center font-bold text-error">
                {text.shortfall(-after)}
              </dd>
            )}
            {rule && (
              <>
                <dt className="text-muted">{text.condition}</dt>
                <dd className="text-right">{unlockConditionText(rule)}</dd>
                {item.progress !== null && (
                  <dd className="col-span-2 mb-1 flex items-center gap-2">
                    <BadgeProgressBar
                      current={item.progress}
                      target={rule.threshold}
                      label={text.progress(item.progress, rule.threshold)}
                    />
                    <span aria-hidden="true" className="shrink-0 text-small tabular-nums">
                      {text.progress(item.progress, rule.threshold)}
                    </span>
                  </dd>
                )}
              </>
            )}
          </dl>
          {priceRow}
        </>
      }
      onClose={close}
    >
      <Button size="dialog" variant="white" onClick={close}>
        {text.cancel}
      </Button>
      <Button
        size="dialog"
        variant="primary"
        disabled={isShort}
        onClick={() => setConfirmingId(item.id)}
      >
        {text.buy}
      </Button>
    </Dialog>
  );
}
