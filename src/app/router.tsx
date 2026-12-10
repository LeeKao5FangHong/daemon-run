import { createBrowserRouter } from 'react-router';

import { TrendsPage } from '@/features/history';

import { AppLayout } from './AppLayout';
import { HistoryRoute } from './HistoryRoute';
import { PlaceholderPage } from './PlaceholderPage';
import { ComponentShowcaseRoute } from './showcase/ComponentShowcaseRoute';

// 所有路由集中在這裡；第一個功能頁面完成後移除 PlaceholderPage
export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <PlaceholderPage /> },
      { path: '/history', element: <HistoryRoute /> },
      // 紀錄詳情（#34）與新增紀錄（#31）尚未開發，網址暫定
      { path: '/history/:activityId', element: <PlaceholderPage /> },
      { path: '/record/new', element: <PlaceholderPage /> },
      { path: '/trends', element: <TrendsPage /> },
      { path: '/components', element: <ComponentShowcaseRoute /> },
      // 通知與個人資料頁尚未開發，先顯示暫時頁面
      { path: '/notifications', element: <PlaceholderPage /> },
      { path: '/profile', element: <PlaceholderPage /> },
    ],
  },
]);
