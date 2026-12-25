// 機器人驗證結果的保存與重設（215-abuse-protection design.md「表單送出與 token 的生命週期」）。
// auth.md 元件表沒有這個 Hook：四個畫面共用同一段 token 處理，抽出來避免重複。
import { useCallback, useRef, useState } from 'react';

import type { TurnstileWidgetHandle } from '@/components/TurnstileWidget';

export function useCaptchaToken() {
  const [token, setToken] = useState<string | null>(null);
  const widgetRef = useRef<TurnstileWidgetHandle>(null);

  /** token 只能用一次：每次呼叫 API 之後、或要求重新驗證時呼叫 */
  const reset = useCallback(() => {
    setToken(null);
    widgetRef.current?.reset();
  }, []);

  /**
   * 送出前取用 token：有就回傳並立即重設（token 只能用一次），沒有就重設並回傳 null，
   * 呼叫端顯示「請重新完成驗證」（AC-AUTH-21）。四個畫面都走這裡，重設時機一致。
   */
  const consume = useCallback((): string | null => {
    const current = token;
    reset();
    return current;
  }, [token, reset]);

  return { onToken: setToken, widgetRef, consume };
}
