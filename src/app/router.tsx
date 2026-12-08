import { createBrowserRouter } from 'react-router';

import { AuthGuard, LoginPage } from '@/features/user';

import { AppLayout } from './AppLayout';
import { PlaceholderPage } from './PlaceholderPage';
import { ComponentShowcaseRoute } from './showcase/ComponentShowcaseRoute';

// 所有路由集中在這裡；第一個功能頁面完成後移除 PlaceholderPage
export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <PlaceholderPage /> },
      { path: '/components', element: <ComponentShowcaseRoute /> },
      // 通知與個人資料頁尚未開發，先顯示暫時頁面
      { path: '/notifications', element: <PlaceholderPage /> },
      { path: '/profile', element: <PlaceholderPage /> },
    ],
  },
  // 登入後不該再看到登入頁。既有頁面等註冊流程可用（#64）後再包進 AuthGuard require="signedIn"（28-email-auth tasks 5.1）
  {
    element: <AuthGuard require="signedOut" />,
    children: [{ path: '/login', element: <LoginPage /> }],
  },
]);
