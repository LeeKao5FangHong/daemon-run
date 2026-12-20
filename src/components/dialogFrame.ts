import { createContext } from 'react';

// 頁面放在電腦版視窗裡時由視窗提供：頁首改成視窗樣式（返回＋標題＋關閉鈕），不鋪景色
export const DialogFrameContext = createContext<{ onClose: () => void; closeLabel: string } | null>(
  null,
);
