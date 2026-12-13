import { Outlet } from 'react-router';

import { HeaderScenery } from '@/components/HeaderScenery';
import { LandscapeScenery } from '@/components/LandscapeScenery';

// 登入、註冊、忘記密碼頁的滿版背景（設計稿 03–05、24–31）：和首頁相同的天空、雲與地景，
// 固定在內容後面。AuthLayout 本身沒有背景色
export function AuthBackground() {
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
      <Outlet />
    </>
  );
}
