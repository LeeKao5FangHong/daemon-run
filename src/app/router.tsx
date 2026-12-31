import { createBrowserRouter, type RouteObject } from 'react-router';

import { BadgeListPage } from '@/features/badge';
import { MyCharacterPage, ShopPage, WardrobePage } from '@/features/character';
import {
  AddFriendPage,
  BlockListPage,
  FriendDetailPage,
  FriendsPage,
  MyDetailPage,
} from '@/features/friend';
import { HistoryPage, TrendsPage } from '@/features/history';
import {
  NotificationCenterPage,
  NotificationSettingsPage,
  UnsubscribeResultPage,
} from '@/features/notify';
import {
  ActivitySelectPage,
  CreateRecordPage,
  GpsGatePage,
  LiveRecordPage,
} from '@/features/record';
import {
  AuthGuard,
  EntryPage,
  ForgotPasswordPage,
  LegalPage,
  LoginPage,
  ProfilePage,
  RegisterPage,
  RegisterProfilePage,
  ResetPasswordPage,
  VerifyCodePage,
  VerifyEmailPage,
  WelcomePage,
} from '@/features/user';

import { LEGAL_PATHS } from '@/lib/legal';
import { legalDocumentSchema } from '@/types/legal';

import { ActivityDetailRoute } from './ActivityDetailRoute';
import { AppLayout } from './AppLayout';
import { AuthBackground } from './AuthBackground';
import { ConsentGate } from './ConsentGate';
import { HistoryShell } from './HistoryShell';
import { HomePage } from './home/HomePage';
import { NotFoundPage } from './NotFoundPage';
import { ComponentShowcaseRoute } from './showcase/ComponentShowcaseRoute';

// 所有路由集中在這裡。
// 登入相關的網址與守門見 28-email-auth design.md「第 5 組依 #70 的 API 串接」
export const routes: RouteObject[] = [
  {
    // 有需要同意的條款時先顯示同意畫面（FR-CONS-05）
    element: (
      <ConsentGate>
        <AppLayout />
      </ConsentGate>
    ),
    children: [
      {
        // 要登入且建立角色才能看；未登入導向登入頁，還沒建立角色導向建立角色（AC-AUTH-10、FR-AUTH-13）
        element: <AuthGuard require="signedIn" />,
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
          { path: '/trends', element: <TrendsPage /> },
          { path: '/badges', element: <BadgeListPage /> },
          // 角色系統（#141）：我的角色、衣櫃、商店；網址暫定
          { path: '/character', element: <MyCharacterPage /> },
          { path: '/character/wardrobe', element: <WardrobePage /> },
          { path: '/shop', element: <ShopPage /> },
          { path: '/friends', element: <FriendsPage /> },
          { path: '/friends/add', element: <AddFriendPage /> },
          { path: '/friends/blocked', element: <BlockListPage /> },
          { path: '/friends/me', element: <MyDetailPage /> },
          { path: '/friends/:friendId', element: <FriendDetailPage /> },
          { path: '/mood-calendar', element: null },
          // 最近刪除用運動紀錄列表的版面，自己是整頁，不蓋在列表上
          { path: '/history/deleted', element: <HistoryPage isDeletedView /> },
          { path: '/notifications', element: <NotificationCenterPage /> },
          { path: '/notifications/settings', element: <NotificationSettingsPage /> },
          // 「設定」：較窄的畫面是一頁，電腦版由 AppLayout 改開視窗
          { path: '/profile', element: <ProfilePage /> },
        ],
      },
      // 元件展示是開發用，不需要帳號
      { path: '/components', element: <ComponentShowcaseRoute /> },
    ],
  },
  // 登入、註冊、忘記密碼頁共用滿版背景
  {
    element: <AuthBackground />,
    children: [
      // 登入後不該再看到歡迎、入口、登入、註冊與忘記密碼頁
      {
        element: <AuthGuard require="signedOut" />,
        children: [
          { path: '/welcome', element: <WelcomePage /> },
          { path: '/welcome/entry', element: <EntryPage /> },
          { path: '/login', element: <LoginPage /> },
          { path: '/register', element: <RegisterPage /> },
          { path: '/forgot-password', element: <ForgotPasswordPage /> },
          { path: '/forgot-password/verify', element: <VerifyCodePage /> },
          { path: '/forgot-password/reset', element: <ResetPasswordPage /> },
        ],
      },
      // 網址不存在：不守門，登入前後都看得到
      { path: '*', element: <NotFoundPage /> },
      // 驗證信連結本身會登入，不守門
      { path: '/register/verified', element: <VerifyEmailPage /> },
      // 每週摘要信的退訂連結免登入（NFR-NOTI-04），不守門
      { path: '/unsubscribe', element: <UnsubscribeResultPage /> },
      // 條款的公開網頁與舊版，登入前後都看得到（FR-CONS-01、03）
      ...legalDocumentSchema.options.flatMap((document) =>
        [LEGAL_PATHS[document], `${LEGAL_PATHS[document]}/:version`].map((path) => ({
          path,
          element: <LegalPage document={document} />,
        })),
      ),
      // 註冊第二步：已登入但還沒建立角色
      {
        element: <AuthGuard require="needsProfile" />,
        children: [{ path: '/register/profile', element: <RegisterProfilePage /> }],
      },
    ],
  },
];

export const router = createBrowserRouter(routes);
