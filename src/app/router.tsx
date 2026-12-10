import { createBrowserRouter } from 'react-router';

import { NotificationCenterPage, NotificationSettingsPage } from '@/features/notify';
import { CreateRecordPage } from '@/features/record';
import { AuthGuard, LoginPage } from '@/features/user';

import { ActivityDetailRoute } from './ActivityDetailRoute';
import { AppLayout } from './AppLayout';
import { HistoryShell } from './HistoryShell';
import { PlaceholderPage } from './PlaceholderPage';
import { ComponentShowcaseRoute } from './showcase/ComponentShowcaseRoute';

// 所有路由集中在這裡；第一個功能頁面完成後移除 PlaceholderPage
export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <PlaceholderPage /> },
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
      { path: '/components', element: <ComponentShowcaseRoute /> },
      { path: '/notifications', element: <NotificationCenterPage /> },
      { path: '/notifications/settings', element: <NotificationSettingsPage /> },
      // 個人資料頁尚未開發，先顯示暫時頁面
      { path: '/profile', element: <PlaceholderPage /> },
    ],
  },
  // 登入後不該再看到登入頁。既有頁面等註冊流程可用（#64）後再包進 AuthGuard require="signedIn"（28-email-auth tasks 5.1）
  {
    element: <AuthGuard require="signedOut" />,
    children: [{ path: '/login', element: <LoginPage /> }],
  },
]);
