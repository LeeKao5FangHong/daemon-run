import { createContext } from 'react';

// 版面提供「開啟設定視窗的通知設定」；中間隔著 AuthGuard，不能用 Outlet context
export const NotificationSettingsContext = createContext<(() => void) | undefined>(undefined);
