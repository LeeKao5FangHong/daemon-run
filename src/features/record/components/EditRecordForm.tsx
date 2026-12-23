import { useEffect, useState } from 'react';

import { activityApi, useUpdateActivity, type ActivityDetail } from '@/features/history';
import { ApiError } from '@/lib/apiError';
import { requestEntryGuide } from '@/lib/entryGuideStore';
import { setLeaveGuard } from '@/lib/leaveGuard';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { LeaveDialog } from './LeaveDialog';
import { RecordFormCard } from './RecordFormCard';

type EditRecordFormProps = {
  activity: ActivityDetail;
  // 儲存成功後離開編輯；放棄修改離開時也是它
  onSaved: () => void;
};

export function EditRecordForm({ activity, onSaved }: EditRecordFormProps) {
  const update = useUpdateActivity(activity.id);
  // 以開啟表單時的版本為準：背景重新查詢到新版本時，不能拿舊內容覆蓋它
  const [base, setBase] = useState(activity);
  // 按「復原」或重新載入時換一個 key 重建表單
  const [formKey, setFormKey] = useState(0);
  const [isDirty, setDirty] = useState(false);
  const [isLeaving, setLeaving] = useState(false);
  // 有改動還沒儲存：頁首返回、面板背景或 Esc 要離開前先詢問
  useEffect(() => {
    if (!isDirty) return undefined;
    return setLeaveGuard(() => {
      setLeaving(true);
      return true;
    });
  }, [isDirty]);
  const isConflict = update.error instanceof ApiError && update.error.code === 'conflict';

  async function reload() {
    setBase(await activityApi.getActivity(activity.id));
    setFormKey((key) => key + 1);
    update.reset();
  }

  return (
    <>
      <RecordFormCard
        key={formKey}
        activity={base}
        onDirtyChange={setDirty}
        onDismissError={update.reset}
        onCancel={() => setFormKey(formKey + 1)}
        isSaving={update.isPending}
        hasError={update.isError}
        onReload={isConflict ? () => void reload() : undefined}
        onSubmit={(input) =>
          update.mutate(
            { input, version: base.version },
            {
              onSuccess: () => {
                showToast(zhTW.toast.saved);
                requestEntryGuide('editHistory');
                onSaved();
              },
            },
          )
        }
      />
      <LeaveDialog
        isOpen={isLeaving}
        title={zhTW.record.leaveTitle}
        text={zhTW.record.leaveText}
        onLeave={onSaved}
        onStay={() => setLeaving(false)}
      />
    </>
  );
}
