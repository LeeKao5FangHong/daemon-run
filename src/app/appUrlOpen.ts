import { App as CapacitorApp } from '@capacitor/app';

import { isNativeApp } from '@/lib/platform';

// 只接受網站網域的連結（Universal Links／App Links），自訂 scheme 任何 App 都能呼叫，不處理
const APP_LINK_HOSTS = new Set(['beta.daemon-run.app', 'daemon-run.app']);

// 連結開啟 App 時，取出要交給路由的路徑；不是網站網域的連結回傳 null
export function toInAppPath(url: string): string | null {
  try {
    const { protocol, host, pathname, search, hash } = new URL(url);
    if (protocol !== 'https:' || !APP_LINK_HOSTS.has(host)) return null;
    return `${pathname}${search}${hash}`;
  } catch {
    return null;
  }
}

// 驗證信等網站連結直接開啟 App 時，換到 App 裡對應的頁面（#241）；網頁版不做事。回傳停止監聽的函式
export function listenAppUrlOpen(navigate: (path: string) => void): () => void {
  if (!isNativeApp()) return () => undefined;
  const listener = CapacitorApp.addListener('appUrlOpen', ({ url }) => {
    const path = toInAppPath(url);
    if (path) navigate(path);
  });
  return () => {
    void listener.then((handle) => handle.remove());
  };
}
