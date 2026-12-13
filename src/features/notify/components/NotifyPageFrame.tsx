import { use, type ReactNode } from 'react';
import { useNavigate } from 'react-router';

import { HeaderScenery } from '@/components/HeaderScenery';
import { HeaderActionsContext } from '@/components/headerActions';
import { PageTitleRow } from '@/components/PageTitleRow';

type NotifyPageFrameProps = {
  title: string;
  backTo: string;
  // 跨在天空與內容交界上的一排按鈕
  toolbar?: ReactNode;
  children: ReactNode;
};

// 頁首沿用運動紀錄列表的天空與山景（PR #67），頁首跟著內容一起捲走，不佔畫面
export function NotifyPageFrame({ title, backTo, toolbar, children }: NotifyPageFrameProps) {
  const navigate = useNavigate();
  const actions = use(HeaderActionsContext);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* 墊在捲動區後面的天空藍：頁首被頂端彈跳拉下來時露出的不是米白 */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-28 bg-sky-top" />
      <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto">
        <header className="relative shrink-0 overflow-hidden bg-sky-morning pb-12 lg:pb-14 lg:[--peak-height:92px]">
          <HeaderScenery />
          <div className="relative mx-auto w-full max-w-240 px-6">
            {/* 返回、標題與通知、選單的位置和其他頁面一致：手機高 72、右邊距 16；電腦版返回鈕由頁首提供 */}
            <PageTitleRow
              title={title}
              onBack={() => void navigate(backTo)}
              action={<div className="-mr-2">{actions}</div>}
              hideBackOnDesktop
              className="max-lg:h-18"
            />
          </div>
        </header>
        <div className="flex-1 shrink-0 bg-cream">
          {toolbar && (
            <div className="relative mx-auto -mt-5.5 flex w-full max-w-240 items-center justify-end gap-3 px-6">
              {toolbar}
            </div>
          )}
          <div className="mx-auto w-full max-w-240 p-6">{children}</div>
        </div>
      </div>
    </div>
  );
}
