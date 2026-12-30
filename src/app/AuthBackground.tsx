import type { ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router';

import { BrandMark } from '@/components/BrandMark';
import { HeaderScenery } from '@/components/HeaderScenery';
import { LandscapeScenery } from '@/components/LandscapeScenery';
import { useBgm } from '@/hooks/useBgm';

// 登入頁、註冊流程與忘記密碼有登入音樂；歡迎與 404 沒有（FR-SND-02）
const hasLoginMusic = (pathname: string) =>
  /^\/(login|register|forgot-password)(\/|$)/.test(pathname);

// 登入、註冊、忘記密碼頁的滿版背景（設計稿 03–05、24–31）：和首頁相同的天空、雲與地景，
// 固定在內容後面。AuthLayout 本身沒有背景色
// 直接包住內容時用 children（條款同意畫面），沒給就顯示子路由
export function AuthBackground({ children }: { children?: ReactNode }) {
  const { pathname } = useLocation();
  // 放在共用版面：登入與註冊之間切換時不重新開始
  useBgm(hasLoginMusic(pathname) ? 'login' : null);

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 bg-sky-morning">
        <LandscapeScenery />
        <div className="[&_[data-testid=mountain]]:hidden">
          <HeaderScenery />
        </div>
        {/* 模糊遮罩，讓欄位與文字在背景上看得清楚 */}
        <div className="absolute inset-0 backdrop-blur-[3px]" />
      </div>
      {/* 左上角的品牌區塊，只在電腦版顯示；不佔版面，也不擋點擊 */}
      <div className="fixed top-3 left-6 z-10 hidden lg:block">
        <BrandMark />
      </div>
      {children ?? <Outlet />}
    </>
  );
}
