import { use, type ReactNode } from 'react';
import { useNavigate } from 'react-router';

import { HeaderScenery } from '@/components/HeaderScenery';
import { HeaderActionsContext } from '@/components/headerActions';
import { PageTitleRow } from '@/components/PageTitleRow';

type PageFrameProps = {
  title: string;
  backTo: string;
  // 跨在天空與內容交界上的一排按鈕
  toolbar?: ReactNode;
  // 標題列下方、天空裡的內容
  headerContent?: ReactNode;
  children: ReactNode;
};

// 通知與趨勢頁共用的頁首：沿用運動紀錄列表的天空與山景（PR #67），頁首跟著內容一起捲走，不佔畫面
export function PageFrame({ title, backTo, toolbar, headerContent, children }: PageFrameProps) {
  const navigate = useNavigate();
  const actions = use(HeaderActionsContext);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <header className="relative overflow-hidden bg-sky-morning pb-14 lg:[--peak-height:92px]">
        <HeaderScenery />
        <div className="relative mx-auto w-full max-w-240 px-6">
          <PageTitleRow
            // 電腦版上方導覽列已有返回，標題在較窄的電腦版面要讓出左上角的按鈕
            className="lg:max-[74rem]:pl-28"
            hideBackOnDesktop
            title={title}
            onBack={() => void navigate(backTo)}
            action={actions}
          />
          {headerContent}
        </div>
      </header>
      {toolbar && (
        <div className="relative mx-auto -mt-5.5 flex w-full max-w-240 items-center justify-end gap-3 px-6">
          {toolbar}
        </div>
      )}
      <div className="mx-auto w-full max-w-240 p-6">{children}</div>
    </div>
  );
}
