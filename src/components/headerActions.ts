import { createContext, type ReactNode } from 'react';

// 自己畫頁首的頁面，用這個放上框架的通知與選單按鈕（桌機由上方導覽列提供）
export const HeaderActionsContext = createContext<ReactNode>(null);
