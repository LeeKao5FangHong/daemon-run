import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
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

// 購買確認視窗（FR-SHOP-04、05，FR-COIN-11、18）：物品、價格與購買後餘額；目標款另列免費獲得的條件。
// 荷包蛋不足時購買鈕不可按，顯示差額與運動可獲得荷包蛋（儲值與兌換上線前沒有其他入口）
export function PurchaseConfirmModal({
  item,
  wallet,
  isPending,
  isError,
  onConfirm,
  onCancel,
}: PurchaseConfirmModalProps) {
  if (!item || item.price === null) return null;

  const after = wallet.coinBalance - item.price;
  const isShort = after < 0;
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

  return (
    <Dialog
      isOpen
      title={text.title}
      icon={icon}
      description={
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-left">
          <dt className="col-span-2 text-center text-button font-bold">{item.name}</dt>
          {item.unlockRule && (
            <>
              <dt className="text-muted">{text.condition}</dt>
              <dd className="text-right">{unlockConditionText(item.unlockRule)}</dd>
            </>
          )}
          <dt className="text-muted">{text.price}</dt>
          <dd className="text-right font-bold tabular-nums">
            {item.price.toLocaleString('en-US')} {unit}
          </dd>
          <dt className="text-muted">{text.balanceAfter}</dt>
          <dd className="text-right font-bold tabular-nums">
            {isShort ? '—' : `${after.toLocaleString('en-US')} ${unit}`}
          </dd>
          {isShort && (
            <dd role="alert" className="col-span-2 mt-1 text-center">
              <span className="block font-bold text-error">{text.shortfall(-after)}</span>
              <span className="block text-small text-muted">{text.earnHint}</span>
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
    </Dialog>
  );
}
