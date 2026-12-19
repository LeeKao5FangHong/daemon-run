import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { zhTW } from '@/locales/zh-TW';

import type { AccessoryEntry, Wallet } from '../types';
import { AccessoryThumb } from './AccessoryThumb';

const text = zhTW.shop.confirm;

type PurchaseConfirmModalProps = {
  // 要購買的商品；null 是關閉
  item: AccessoryEntry | null;
  wallet: Wallet;
  isPending: boolean;
  isError: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  onGoBuyGems: () => void;
};

// 購買確認視窗（FR-SHOP-04、05）：商品、價格與購買後餘額；餘額不足時購買鈕不可按並說明
export function PurchaseConfirmModal({
  item,
  wallet,
  isPending,
  isError,
  onConfirm,
  onCancel,
  onGoBuyGems,
}: PurchaseConfirmModalProps) {
  if (!item || item.price === null || item.priceCurrency === null) return null;

  const currency = item.priceCurrency;
  const balance = currency === 'coin' ? wallet.coinBalance : wallet.gemBalance;
  const after = balance - item.price;
  const isShort = after < 0;
  const unit = zhTW.shop.currency[currency];

  return (
    <Dialog
      isOpen
      title={text.title}
      icon={<AccessoryThumb accessoryId={item.id} className="h-20 w-auto" />}
      description={
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-left">
          <dt className="col-span-2 text-center text-button font-bold">{item.name}</dt>
          <dt className="text-muted">{text.price}</dt>
          <dd className="text-right font-bold tabular-nums">
            {item.price.toLocaleString('en-US')} {unit}
          </dd>
          <dt className="text-muted">{text.balanceAfter}</dt>
          <dd className="text-right font-bold tabular-nums">
            {isShort ? '—' : `${after.toLocaleString('en-US')} ${unit}`}
          </dd>
          {isShort && (
            <dd role="alert" className="col-span-2 mt-1 text-center font-bold text-error">
              {currency === 'gem' ? text.shortGem : text.shortCoin}
            </dd>
          )}
          {isError && (
            <dd role="alert" className="col-span-2 mt-1 text-center font-bold text-error">
              {text.failed}
            </dd>
          )}
        </dl>
      }
      onClose={onCancel}
    >
      <Button size="dialog" variant="white" onClick={onCancel}>
        {text.cancel}
      </Button>
      <Button size="dialog" variant="primary" disabled={isShort || isPending} onClick={onConfirm}>
        {isPending ? text.buying : text.confirm}
      </Button>
      {/* 取消與確認維持左右一排，前往購買自己佔下一行 */}
      {isShort && currency === 'gem' && (
        <Button size="dialog" variant="sky" className="w-full!" onClick={onGoBuyGems}>
          {text.goBuyGems}
        </Button>
      )}
    </Dialog>
  );
}
