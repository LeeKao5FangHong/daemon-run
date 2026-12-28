import { BadgeProgressBar } from '@/components/BadgeProgressBar';
import { BottomSheet } from '@/components/BottomSheet';
import { CloseIcon } from '@/components/icons/CloseIcon';
import { zhTW } from '@/locales/zh-TW';

import type { UnlockRule } from '../types';
import { unlockConditionText } from '../unlockText';
import { CoinAmount } from './CoinAmount';

const copy = zhTW.badge.detail;

type UnlockDetailModalProps = {
  name: string;
  // 大圖（單品圖或色票）
  picture: React.ReactNode;
  unlockRule: UnlockRule | null;
  // 條件的目前數值；null 時不顯示進度
  progress: number | null;
  price: number | null;
  onClose: () => void;
};

// 未擁有物品的取得方式（條件、進度與價格），版面比照徽章詳情（BadgeDetailModal）；最寬 329px（393 寬手機上的寬度）
export function UnlockDetailModal({
  name,
  picture,
  unlockRule,
  progress,
  price,
  onClose,
}: UnlockDetailModalProps) {
  return (
    <BottomSheet
      isPage
      pageClassName="-top-8 bottom-8 max-w-[329px]!"
      title={name}
      onCancel={onClose}
    >
      <div className="flex flex-col items-center gap-3 overflow-y-auto px-6 pb-4 text-center">
        <button
          type="button"
          aria-label={copy.close}
          onClick={onClose}
          className="flex size-10 cursor-pointer items-center justify-center self-end rounded-full outline-hidden"
        >
          <CloseIcon />
        </button>
        <div className="flex size-52 shrink-0 items-center justify-center">{picture}</div>
        <p className="rounded-full bg-disabled px-3 py-1 text-small font-bold text-muted">
          {copy.lockedLabel}
        </p>
        <div className="w-full border-y-2 border-primary/10 py-2">
          <p className="text-title font-bold">{name}</p>
        </div>
        <dl className="w-full text-left">
          {unlockRule && (
            <>
              <dt className="text-small font-bold text-primary/50">{copy.condition}</dt>
              <dd className="mb-3 text-body">{unlockConditionText(unlockRule)}</dd>
            </>
          )}
          {unlockRule && progress !== null && (
            <>
              <dt className="text-small font-bold text-primary/50">{copy.progress}</dt>
              <dd className="mb-3 flex flex-col gap-1.5 text-body tabular-nums">
                <span>{zhTW.shop.confirm.progress(progress, unlockRule.threshold)}</span>
                <BadgeProgressBar
                  current={progress}
                  target={unlockRule.threshold}
                  label={zhTW.shop.confirm.progress(progress, unlockRule.threshold)}
                />
              </dd>
            </>
          )}
          {unlockRule && price !== null && (
            <dt className="mb-3 text-center text-small font-bold text-muted">
              {zhTW.shop.confirm.or}
            </dt>
          )}
          {price !== null && (
            <>
              <dt className="text-small font-bold text-primary/50">{zhTW.shop.confirm.price}</dt>
              <dd className="text-body">
                <CoinAmount amount={price} />
              </dd>
            </>
          )}
        </dl>
      </div>
    </BottomSheet>
  );
}
