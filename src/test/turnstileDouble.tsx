// TurnstileWidget 的測試替身：setup.ts 以 vi.mock 套到所有元件測試，不載入 Cloudflare 的 script。
// 預設一掛上就回報 TEST_CAPTCHA_TOKEN；測試把 turnstileDouble.mode 改成 'none' 可模擬驗證沒通過（AC-AUTH-21）。
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';

import type { TurnstileWidgetHandle } from '@/components/TurnstileWidget';
import type { CaptchaAction } from '@/types/api/auth';

export const TEST_CAPTCHA_TOKEN = 'test-captcha-token';

export const turnstileDouble = {
  mode: 'pass' as 'pass' | 'none',
  /** 各 action 被重設的次數 */
  resets: [] as CaptchaAction[],
  reset() {
    this.mode = 'pass';
    this.resets = [];
  },
};

function currentToken(): string | null {
  return turnstileDouble.mode === 'pass' ? TEST_CAPTCHA_TOKEN : null;
}

interface Props {
  action: CaptchaAction;
  onToken: (token: string | null) => void;
  ref?: Ref<TurnstileWidgetHandle>;
  className?: string;
}

export function TurnstileWidget({ action, onToken, ref }: Props) {
  const onTokenRef = useRef(onToken);
  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  useImperativeHandle(ref, () => ({
    reset() {
      turnstileDouble.resets.push(action);
      onTokenRef.current(currentToken());
    },
  }));

  useEffect(() => {
    onTokenRef.current(currentToken());
  }, []);

  return <div data-testid={`turnstile-${action}`} />;
}
