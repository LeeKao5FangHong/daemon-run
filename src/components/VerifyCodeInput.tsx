import { useEffect, useId, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';

import { zhTW } from '@/locales/zh-TW';

import { FieldError } from './FieldError';

export const VERIFY_CODE_LENGTH = 6;
const DEFAULT_RESEND_INTERVAL_SEC = 60;

type VerifyCodeInputProps = {
  value: string;
  onChange: (code: string) => void;
  // 6 位都填滿時呼叫
  onComplete?: (code: string) => void;
  // 輸錯後的剩餘次數，顯示「驗證碼錯誤，請重新輸入（剩餘 N 次）」（AC-AUTH-15）
  remainingAttempts?: number;
  // 其他錯誤，例如驗證碼已失效；有值時取代剩餘次數的訊息
  error?: string;
  onResend: () => void;
  resendIntervalSec?: number;
  disabled?: boolean;
  // 只給螢幕閱讀器讀的標籤（設計稿 25_Verify_Code 畫面上沒有「驗證碼」字樣）
  hideLabel?: boolean;
};

const text = zhTW.auth.verifyCode;

function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

// 剩餘秒數；畫面打開或按下重新發送時開始計時（AC-AUTH-16）
function useCountdown(intervalSec: number) {
  const [endAt, setEndAt] = useState(() => Date.now() + intervalSec * 1000);
  const [secondsLeft, setSecondsLeft] = useState(intervalSec);

  useEffect(() => {
    const tick = () => setSecondsLeft(Math.max(0, Math.ceil((endAt - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [endAt]);

  return {
    secondsLeft,
    restart: () => {
      setSecondsLeft(intervalSec);
      setEndAt(Date.now() + intervalSec * 1000);
    },
  };
}

// 6 位數驗證碼：輸入後自動跳下一格、可整串貼上、退格回上一格，含重新發送倒數（auth.md 元件表）
export function VerifyCodeInput({
  value,
  onChange,
  onComplete,
  remainingAttempts,
  error,
  onResend,
  resendIntervalSec = DEFAULT_RESEND_INTERVAL_SEC,
  disabled = false,
  hideLabel = false,
}: VerifyCodeInputProps) {
  const errorId = useId();
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);
  const { secondsLeft, restart } = useCountdown(resendIntervalSec);
  const digits = Array.from({ length: VERIFY_CODE_LENGTH }, (_, index) => value[index] ?? '');
  const errorMessage =
    error ?? (remainingAttempts !== undefined ? text.wrong(remainingAttempts) : undefined);

  function focusAt(index: number) {
    inputsRef.current[Math.min(Math.max(index, 0), VERIFY_CODE_LENGTH - 1)]?.focus();
  }

  // 從第 index 格開始填入，回傳新的驗證碼
  function fillFrom(index: number, input: string) {
    const next = digits.slice();
    const chars = onlyDigits(input).slice(0, VERIFY_CODE_LENGTH - index);
    chars.split('').forEach((char, offset) => {
      next[index + offset] = char;
    });
    const code = next.join('');
    onChange(code);
    focusAt(index + Math.max(chars.length, 1));
    if (chars.length > 0 && onlyDigits(code).length === VERIFY_CODE_LENGTH) onComplete?.(code);
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Backspace' && digits[index] === '' && index > 0) {
      event.preventDefault();
      const next = digits.slice();
      next[index - 1] = '';
      onChange(next.join(''));
      focusAt(index - 1);
    }
  }

  function handlePaste(index: number, event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    fillFrom(index, event.clipboardData.getData('text'));
  }

  function handleResend() {
    onResend();
    restart();
  }

  return (
    <div className="flex w-full max-w-80 flex-col items-center gap-3">
      <fieldset
        aria-describedby={errorMessage ? errorId : undefined}
        className="flex w-full flex-col"
      >
        <legend className={hideLabel ? 'sr-only' : 'mb-1 text-body'}>{text.label}</legend>
        <div className="flex justify-between gap-2">
          {digits.map((digit, index) => (
            <input
              // 位置固定，用 index 當 key
              key={index}
              ref={(element) => {
                inputsRef.current[index] = element;
              }}
              aria-label={text.digit(index + 1)}
              aria-invalid={errorMessage ? true : undefined}
              inputMode="numeric"
              autoComplete={index === 0 ? 'one-time-code' : 'off'}
              maxLength={index === 0 ? VERIFY_CODE_LENGTH : 1}
              value={digit}
              disabled={disabled}
              onChange={(event) => {
                const input = onlyDigits(event.target.value);
                if (input === '') {
                  const next = digits.slice();
                  next[index] = '';
                  onChange(next.join(''));
                  return;
                }
                // 已有數字時新輸入的那一位在最後
                fillFrom(index, digit && input.length > 1 ? input.slice(-1) : input);
              }}
              onKeyDown={(event) => handleKeyDown(index, event)}
              onPaste={(event) => handlePaste(index, event)}
              onFocus={(event) => event.target.select()}
              className={`-m-1 h-15 w-13 rounded-input border-2 text-center text-h1 text-input-text focus:outline-hidden enabled:focus:border-green-deep night:enabled:focus:border-sky enabled:focus:bg-green-soft enabled:focus:text-ink autofill:text-ink disabled:cursor-not-allowed disabled:border-disabled-line disabled:bg-disabled-soft ${errorMessage ? 'border-error bg-error-soft' : 'border-primary bg-surface'}`}
            />
          ))}
        </div>
        {errorMessage && <FieldError id={errorId} message={errorMessage} className="mt-3" />}
      </fieldset>
      {/* 設計稿是文字連結：倒數中為灰字且不可按，倒數結束後可按（AC-AUTH-16） */}
      <button
        type="button"
        disabled={disabled || secondsLeft > 0}
        onClick={handleResend}
        className="focus-ring cursor-pointer rounded-sm px-1 text-body font-bold text-primary underline-offset-4 enabled:hover:underline disabled:cursor-not-allowed disabled:font-normal disabled:text-muted"
      >
        {secondsLeft > 0 ? text.resendIn(secondsLeft) : text.resend}
      </button>
    </div>
  );
}
