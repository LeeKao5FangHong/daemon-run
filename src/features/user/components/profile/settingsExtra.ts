import { createContext, type ReactNode } from 'react';

// 設定裡其他功能放進來的區塊（例如好友系統的「我的個人狀態」）。
// 由 app 層提供，user 不直接匯入其他功能，避免功能之間循環匯入
export const SettingsExtraContext = createContext<ReactNode>(null);
