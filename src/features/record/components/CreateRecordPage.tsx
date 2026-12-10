import { HeaderScenery } from '@/components/HeaderScenery';
import { PageTitleRow } from '@/components/PageTitleRow';
import { useCreateActivity } from '@/features/history';
import { useGoBack } from '@/hooks/useGoBack';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { RecordFormCard } from './RecordFormCard';

// 建立紀錄頁（由「紀錄列表 > 建立」進入），外觀依 Penpot：手機為早晨漸層與山。
// 頁首由本頁自己畫（AppShell 的 hasPageHeader），只有下面的內容捲動
export function CreateRecordPage() {
  const goBack = useGoBack('/history');
  const create = useCreateActivity();

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-sky-morning lg:hidden">
        <HeaderScenery />
      </div>
      <header className="relative mx-auto w-full max-w-240 shrink-0 px-6">
        <PageTitleRow
          title={zhTW.record.createTitle}
          onBack={goBack}
          // 寬版和紀錄詳情一樣用分隔線，不用卡片框
          className="wide:border-b-2 wide:border-primary/30"
        />
      </header>
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex w-full max-w-100 flex-col gap-4 px-3.5 pt-2 pb-16 md:max-w-240 md:px-6">
          <RecordFormCard
            onCancel={goBack}
            isSaving={create.isPending}
            hasError={create.isError}
            onSubmit={(activity) =>
              create.mutate(activity, {
                onSuccess: () => {
                  showToast(zhTW.toast.created);
                  goBack();
                },
              })
            }
          />
        </div>
      </div>
    </div>
  );
}
