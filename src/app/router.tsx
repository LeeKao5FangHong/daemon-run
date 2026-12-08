import { createBrowserRouter } from 'react-router';

import { CreateRecordPage } from '@/features/record';

import { ActivityDetailRoute } from './ActivityDetailRoute';
import { AppLayout } from './AppLayout';
import { HistoryShell } from './HistoryShell';
import { HomePage } from './home/HomePage';
import { PlaceholderPage } from './PlaceholderPage';
import { ComponentShowcaseRoute } from './showcase/ComponentShowcaseRoute';

// 所有路由集中在這裡；第一個功能頁面完成後移除 PlaceholderPage
export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      {
        element: <HistoryShell />,
        children: [
          // 列表由 HistoryShell 自己畫，詳情與建立紀錄蓋在上面時才不會重新載入
          { path: '/history', element: null },
          // 網址暫定
          { path: '/history/:activityId', element: <ActivityDetailRoute /> },
          { path: '/record/new', element: <CreateRecordPage /> },
        ],
      },
      // 以下頁面尚未開發，先顯示暫時頁面
      // 選擇運動畫面，網址暫定
      { path: '/workout/select', element: <PlaceholderPage /> },
      { path: '/overview', element: <PlaceholderPage /> },
      { path: '/badges', element: <PlaceholderPage /> },
      { path: '/mood-calendar', element: <PlaceholderPage /> },
      { path: '/components', element: <ComponentShowcaseRoute /> },
      // 通知與個人資料頁尚未開發，先顯示暫時頁面
      { path: '/notifications', element: <PlaceholderPage /> },
      { path: '/profile', element: <PlaceholderPage /> },
      // 通知設定的暫時頁面。放在最後，讓正式頁面（#69）的同名路由優先；#69 合併後可刪
      { path: '/notifications/settings', element: <PlaceholderPage /> },
    ],
  },
]);
