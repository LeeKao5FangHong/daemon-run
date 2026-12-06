import { HistoryPage } from '@/features/history';

// 不做路由分割：頁首與搜尋列要一開始就在，載入中只有紀錄區顯示骨架
export function HistoryRoute() {
  return <HistoryPage />;
}
