import { createBrowserRouter } from 'react-router';

import { PlaceholderPage } from './PlaceholderPage';

// 所有路由集中在這裡；第一個功能頁面完成後移除 PlaceholderPage
export const router = createBrowserRouter([
  {
    path: '/',
    element: <PlaceholderPage />,
  },
]);
