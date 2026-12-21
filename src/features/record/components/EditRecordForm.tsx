import { useState } from 'react';

import { activityApi, useUpdateActivity, type ActivityDetail } from '@/features/history';
import { ApiError } from '@/lib/apiError';
import { requestEntryGuide } from '@/lib/entryGuideStore';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { RecordFormCard } from './RecordFormCard';

type EditRecordFormProps = {
  activity: ActivityDetail;
  // 儲存成功後離開編輯
  onSaved: () => void;
};

export function EditRecordForm({ activity, onSaved }: EditRecordFormProps) {
  const update = useUpdateActivity(activity.id);
  // 以開啟表單時的版本為準：背景重新查詢到新版本時，不能拿舊內容覆蓋它
  const [base, setBase] = useState(activity);
  // 按「復原」或重新載入時換一個 key 重建表單
  const [formKey, setFormKey] = useState(0);
  const isConflict = update.error instanceof ApiError && update.error.code === 'conflict';

  async function reload() {
    setBase(await activityApi.getActivity(activity.id));
    setFormKey((key) => key + 1);
    update.reset();
  }

  return (
    <RecordFormCard
      key={formKey}
      activity={base}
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
  );
}
