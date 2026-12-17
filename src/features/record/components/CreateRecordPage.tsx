import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { z } from 'zod';

import { ApiError } from '@/lib/apiError';
import { HeaderScenery } from '@/components/HeaderScenery';
import { PageTitleRow } from '@/components/PageTitleRow';
import { useCreateActivity } from '@/features/history';
import { useGoBack } from '@/hooks/useGoBack';
import { floorToMinute } from '@/lib/taipeiTime';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';
import { brokenRecordSchema } from '@/types/api/activities';

import { timedRecordSchema } from '../timedRecord';
import { CreatedResult } from './CreatedResult';
import { RecordFormCard } from './RecordFormCard';

// 計時頁帶來的內容換成表單的預填值；時長無條件捨去到整分鐘。沒有或格式不對就回 undefined
function toInitial(state: unknown) {
  const parsed = timedRecordSchema.safeParse(state);
  if (!parsed.success) return undefined;
  const { activityType, durationSec } = parsed.data;
  const startedAt = floorToMinute(parsed.data.startedAt);
  return {
    type: activityType,
    startedAt,
    endedAt: startedAt + floorToMinute(durationSec * 1000),
  };
}

// 建立完成後記在路由 state 的內容
const createdSchema = z.object({
  createdId: z.string(),
  badgeIds: z.array(z.string()).optional(),
  brokenRecords: z.array(brokenRecordSchema).optional(),
});

// 建立紀錄頁（由「紀錄列表 > 建立」進入），外觀依 Penpot：手機為早晨漸層與山。
// 頁首由本頁自己畫（AppShell 的 hasPageHeader），只有下面的內容捲動
export function CreateRecordPage() {
  const { state } = useLocation();
  // 建立完成的編號記在路由 state，重新整理不會又出現表單而重複建立
  const created = createdSchema.safeParse(state).data;
  return created ? (
    <CreatedResult
      id={created.createdId}
      badgeIds={created.badgeIds}
      brokenRecords={created.brokenRecords}
    />
  ) : (
    <CreateRecordForm />
  );
}

function CreateRecordForm() {
  const goBackToPrevious = useGoBack('/history');
  const navigate = useNavigate();
  const { state } = useLocation();
  const [initial] = useState(() => toInitial(state));
  // 從計時頁來的：取消回選擇運動、儲存後接完成冒險畫面（計時頁已從瀏覽紀錄換掉）
  const goBack = initial
    ? () => void navigate('/workout/select', { replace: true })
    : goBackToPrevious;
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
            initial={initial}
            onCancel={goBack}
            isSaving={create.isPending}
            hasError={create.isError}
            errorCode={create.error instanceof ApiError ? create.error.code : undefined}
            onSubmit={(activity) =>
              create.mutate(activity, {
                onSuccess: ({ activityId, badges, brokenRecords }) => {
                  showToast(zhTW.toast.created);
                  if (!initial) return goBack();
                  const badgeIds = badges
                    .filter((badge) => badge.action === 'grant')
                    .map((badge) => badge.badgeId);
                  void navigate('.', {
                    replace: true,
                    state: { createdId: activityId, badgeIds, brokenRecords },
                  });
                },
              })
            }
          />
        </div>
      </div>
    </div>
  );
}
