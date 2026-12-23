import { useState } from 'react';
import { Route, Routes, useLocation, useOutlet } from 'react-router';

import { BottomSheet } from '@/components/BottomSheet';
import { useGoBack } from '@/hooks/useGoBack';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { isLeaveBlocked } from '@/lib/leaveGuard';
import { zhTW } from '@/locales/zh-TW';

import { HistoryRoute } from './HistoryRoute';

// 與桌機導覽列相同的斷點
const DESKTOP_QUERY = '(min-width: 64rem)';

// 列表、詳情與建立紀錄共用的外層：桌機版詳情與建立紀錄用置中視窗蓋在列表上，手機版仍是整頁
export function HistoryShell() {
  const location = useLocation();
  const page = useOutlet();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const goBack = useGoBack('/history');
  // 點背景、按 Esc 也走這裡：頁面有未儲存的內容時先讓它詢問
  const close = () => {
    if (!isLeaveBlocked()) goBack();
  };
  const isList = location.pathname === '/history';
  // 面板後面的列表沿用離開時的網址，篩選與排序才不會跑掉
  const [listLocation, setListLocation] = useState(isList ? location : null);
  if (isList && listLocation !== location) setListLocation(location);

  // 建立完成後的結算畫面是整頁的，放進視窗會被壓扁
  const state = location.state as { createdId?: string; gpsResult?: unknown } | null;
  const isResult =
    location.pathname === '/record/new' && Boolean(state?.createdId ?? state?.gpsResult);

  if (!isList && (!isDesktop || isResult)) return page;

  return (
    <>
      <div className={`flex min-h-0 flex-1 flex-col ${isList ? '' : 'print:hidden'}`}>
        <Routes location={isList ? location : (listLocation ?? '/history')}>
          <Route path="/history" element={<HistoryRoute />} />
        </Routes>
      </div>
      {!isList && (
        <BottomSheet
          isPage
          // 詳情開著時頁首的通知與選單還能點；建立紀錄有輸入內容時換頁會遺失，仍鎖住
          keepHeaderUsable={location.pathname !== '/record/new'}
          title={location.pathname === '/record/new' ? zhTW.record.createTitle : zhTW.detail.title}
          onCancel={close}
        >
          {page}
        </BottomSheet>
      )}
    </>
  );
}
