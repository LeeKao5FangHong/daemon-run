import { createBrowserRouter } from 'react-router';

import { BadgeListPage } from '@/features/badge';
import { HistoryPage } from '@/features/history';
import { NotificationCenterPage, NotificationSettingsPage } from '@/features/notify';
import {
  ActivitySelectPage,
  CreateRecordPage,
  GpsGatePage,
  LiveRecordPage,
} from '@/features/record';
import { AuthGuard, LoginPage } from '@/features/user';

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
      // 定位、選擇運動與計時中（#78），網址暫定
      { path: '/workout/gps', element: <GpsGatePage /> },
      { path: '/workout/select', element: <ActivitySelectPage /> },
      { path: '/workout/live/:activityType', element: <LiveRecordPage /> },
      // 以下頁面尚未開發，先顯示暫時頁面
      { path: '/overview', element: <PlaceholderPage /> },
      { path: '/badges', element: <BadgeListPage /> },
      { path: '/mood-calendar', element: <PlaceholderPage /> },
      // 最近刪除用運動紀錄列表的版面，自己是整頁，不蓋在列表上
      { path: '/history/deleted', element: <HistoryPage isDeletedView /> },
      { path: '/components', element: <ComponentShowcaseRoute /> },
      { path: '/notifications', element: <NotificationCenterPage /> },
      { path: '/notifications/settings', element: <NotificationSettingsPage /> },
      // 個人資料頁尚未開發，先顯示暫時頁面
      { path: '/profile', element: <PlaceholderPage /> },
      // 通知設定的暫時頁面。放在最後，讓正式頁面（#69）的同名路由優先；#69 合併後可刪
      { path: '/notifications/settings', element: <PlaceholderPage /> },
    ],
  },
  // 登入後不該再看到登入頁。既有頁面等註冊流程可用（#64）後再包進 AuthGuard require="signedIn"（28-email-auth tasks 5.1）
  {
    element: <AuthGuard require="signedOut" />,
    children: [{ path: '/login', element: <LoginPage /> }],
  },
]);
