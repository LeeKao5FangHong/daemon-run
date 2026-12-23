// 機器人驗證元件（NFR-AUTH-07、auth.md 元件表 TurnstileWidget）。
// 直接載入 Cloudflare 的 script，不加套件（215-abuse-protection design.md「TurnstileWidget 直接載入 Cloudflare 的 script，不加套件」）。
// 大多數人不需要操作：appearance 為 interaction-only，只有 Turnstile 要求互動時才顯示。
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';

import type { CaptchaAction } from '@/types/api/auth';

export const TURNSTILE_SCRIPT_URL =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
/** Cloudflare 提供的測試 site key：永遠通過，搭配測試 secret 使用 */
export const TEST_SITE_KEY = '1x00000000000000000000AA';
/** 正式環境的 widget（2026-12-23 建立）；site key 本來就會出現在網頁原始碼，不是機密 */
const PRODUCTION_SITE_KEY = '0x4AAAAAAG9m3lV6pTj6dmOl';

function siteKey(): string {
  const override = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined;
  if (override) return override;
  return import.meta.env.DEV ? TEST_SITE_KEY : PRODUCTION_SITE_KEY;
}

interface TurnstileApi {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let loader: Promise<TurnstileApi> | undefined;

/** 整個 App 只載入一次 script */
function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loader ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = TURNSTILE_SCRIPT_URL;
    script.async = true;
    script.addEventListener('load', () => {
      if (window.turnstile) {
        resolve(window.turnstile);
        return;
      }
      loader = undefined;
      script.remove();
      reject(new Error('Turnstile script loaded without window.turnstile'));
    });
    script.addEventListener('error', () => {
      loader = undefined;
      script.remove();
      reject(new Error('Turnstile script failed to load'));
    });
    document.head.append(script);
  });
  return loader;
}

/** 只給測試用：清掉已載入的 script 狀態 */
export function resetTurnstileLoaderForTest(): void {
  loader = undefined;
}

export interface TurnstileWidgetHandle {
  /** 每次送出後呼叫：token 只能用一次，重設後會取得新的 */
  reset(): void;
}

interface TurnstileWidgetProps {
  /** 與 api 函式檢查的 action 相同（src/types/api/auth.ts 的 captchaActions） */
  action: CaptchaAction;
  /** 通過時回報 token；過期、出錯或重設時回報 null */
  onToken: (token: string | null) => void;
  ref?: Ref<TurnstileWidgetHandle>;
  className?: string;
}

export function TurnstileWidget({ action, onToken, ref, className }: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<{ api: TurnstileApi; id: string } | undefined>(undefined);
  // script 載入失敗時沒有元件可重設；reset() 改為遞增它，重新載入並 render
  const [loadAttempt, setLoadAttempt] = useState(0);
  // 讓 render 時傳入的 callback 一直呼叫到最新的 onToken
  const onTokenRef = useRef(onToken);
  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  useImperativeHandle(ref, () => ({
    reset() {
      onTokenRef.current(null);
      const widget = widgetRef.current;
      if (widget) widget.api.reset(widget.id);
      else setLoadAttempt((attempt) => attempt + 1);
    },
  }));

  useEffect(() => {
    let cancelled = false;
    loadTurnstile()
      .then((api) => {
        if (cancelled || !containerRef.current) return;
        const id = api.render(containerRef.current, {
          sitekey: siteKey(),
          action,
          appearance: 'interaction-only',
          language: 'zh-tw',
          theme: 'auto',
          'refresh-expired': 'auto',
          callback: (token: string) => onTokenRef.current(token),
          'expired-callback': () => onTokenRef.current(null),
          'error-callback': () => onTokenRef.current(null),
        });
        widgetRef.current = { api, id };
      })
      .catch((error: unknown) => {
        // 載入失敗時沒有 token，送出時會提示重新驗證（AC-AUTH-21）
        console.error(error);
      });
    return () => {
      cancelled = true;
      const widget = widgetRef.current;
      if (widget) widget.api.remove(widget.id);
      widgetRef.current = undefined;
    };
  }, [action, loadAttempt]);

  // Turnstile 不需要互動時容器是空的：empty:hidden 讓它不佔版型的間距（design.md「appearance: 'interaction-only'」）
  return (
    <div ref={containerRef} className={['empty:hidden', className].filter(Boolean).join(' ')} />
  );
}
