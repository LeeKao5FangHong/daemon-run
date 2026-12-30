import { useState } from 'react';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { FriedEgg } from '@/components/FriedEgg';
import { ArrowDownIcon } from '@/components/icons/ArrowDownIcon';
import { PopcornChicken } from '@/components/PopcornChicken';
import { zhTW } from '@/locales/zh-TW';

import { EGGS_PER_GEM } from '../types';

const text = zhTW.shop.exchange;

type ExchangeModalProps = {
  // 目前有幾個鹹酥雞：最多能換這麼多
  gemBalance: number;
  isPending: boolean;
  isError: boolean;
  onConfirm: (gems: number) => void;
  onCancel: () => void;
};

// 用鹹酥雞換荷包蛋：預設 1 個，可逐一增減、直接跳到最小、最大值，或直接輸入數字（規格沒有兌換，暫定）
export function ExchangeModal({
  gemBalance,
  isPending,
  isError,
  onConfirm,
  onCancel,
}: ExchangeModalProps) {
  // 數量用文字存：輸入時可以暫時清空，不會一刪就跳回 1
  const [draft, setDraft] = useState('1');
  const [isConfirming, setConfirming] = useState(false);
  const canExchange = gemBalance >= 1;
  const max = Math.max(gemBalance, 1);
  const gems = Math.min(draft === '' ? 0 : Number(draft), max);
  const setGems = (next: number) => setDraft(String(next));
  // 只留數字、去掉開頭的 0；超過最大值就停在最大值，下方換算馬上跟著變
  const typeGems = (value: string) => {
    const digits = value.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    setDraft(digits !== '' && Number(digits) > max ? String(max) : digits);
  };

  const steps = [
    { label: text.min, symbol: '<<', next: 1, isDisabled: gems <= 1 },
    { label: text.decrease, symbol: '−', next: gems - 1, isDisabled: gems <= 1 },
    { label: text.increase, symbol: '+', next: gems + 1, isDisabled: gems >= max },
    { label: text.max, symbol: '>>', next: max, isDisabled: gems >= max },
  ];
  const stepButton = ({ label, symbol, next, isDisabled }: (typeof steps)[number]) => (
    <button
      key={label}
      type="button"
      aria-label={label}
      disabled={isDisabled}
      onClick={() => setGems(next)}
      className="focus-ring press-bounce flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-primary bg-surface text-button font-bold disabled:cursor-not-allowed disabled:opacity-40 night:text-white"
    >
      {symbol}
    </button>
  );

  const eggs = gems * EGGS_PER_GEM;
  const [spendText, getText] = text.summary(gems, eggs);
  // 「將使用 … 鹹酥雞 換 … 荷包蛋」，名稱後面各接自己的圖示
  const summary = (
    <span className="flex flex-wrap items-center justify-center gap-x-2">
      <span className="flex items-center gap-1">
        {spendText}
        <PopcornChicken className="h-6" />
      </span>
      <span className="flex items-center gap-1">
        {getText}
        <FriedEgg className="size-6" />
      </span>
    </span>
  );

  return (
    <>
      <Dialog
        isOpen
        title={text.title}
        description={
          <div className="flex flex-col items-center gap-3">
            {/* 第一行：大字的兌換結果；第三行有完整文字，這行不重複念 */}
            <p
              aria-hidden="true"
              className="flex items-center justify-center text-4xl tracking-tighter font-bold tabular-nums"
            >
              {gems}
              <PopcornChicken className="ml-1 h-12" />
              <ArrowDownIcon className="mr-2 ml-1 size-8 -rotate-90 text-muted" />
              {eggs}
              <FriedEgg className="ml-1 size-12" />
            </p>
            {/* 第二行：調整數量 */}
            <div className="flex items-center justify-center gap-1.5">
              {steps.slice(0, 2).map(stepButton)}
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                aria-label={text.amount}
                value={draft === '' ? '' : String(gems)}
                onChange={(event) => typeGems(event.target.value)}
                // 離開輸入框時，空白或 0 回到最小值 1
                onBlur={() => gems < 1 && setGems(1)}
                className="focus-ring h-10 w-20 rounded-full border-2 border-primary bg-surface text-center text-title font-bold tabular-nums night:text-white"
              />
              {steps.slice(2).map(stepButton)}
            </div>
            <p className="text-muted/70">{summary}</p>
            {!canExchange && (
              <p role="alert" className="font-bold text-error">
                {zhTW.shop.confirm.shortGem}
              </p>
            )}
          </div>
        }
        onClose={onCancel}
      >
        <Button size="dialog" variant="white" onClick={onCancel}>
          {text.cancel}
        </Button>
        <Button
          size="dialog"
          variant="primary"
          disabled={!canExchange || gems < 1}
          onClick={() => setConfirming(true)}
        >
          {text.submit}
        </Button>
      </Dialog>
      {/* 再確認一次才扣款；取消回到選數量 */}
      <Dialog
        isOpen={isConfirming}
        title={text.confirmTitle}
        description={
          <>
            {summary}
            {isError && (
              <span role="alert" className="mt-1 block font-bold text-error">
                {text.failed}
              </span>
            )}
          </>
        }
        onClose={() => setConfirming(false)}
      >
        <Button size="dialog" variant="white" onClick={() => setConfirming(false)}>
          {text.cancel}
        </Button>
        <Button
          size="dialog"
          variant="primary"
          disabled={isPending}
          onClick={() => onConfirm(gems)}
        >
          {isPending ? text.exchanging : text.confirm}
        </Button>
      </Dialog>
    </>
  );
}
