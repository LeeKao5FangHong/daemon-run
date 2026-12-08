import { useState } from 'react';

import { useUpdateActivity, type ActivityDetail } from '@/features/history';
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
  // 按「復原」時換一個 key 重建表單，欄位就回到儲存的資料
  const [version, setVersion] = useState(0);

  return (
    <RecordFormCard
      key={version}
      activity={activity}
      onCancel={() => setVersion(version + 1)}
      isSaving={update.isPending}
      hasError={update.isError}
      onSubmit={(values) =>
        update.mutate(values, {
          onSuccess: () => {
            showToast(zhTW.toast.saved);
            onSaved();
          },
        })
      }
    />
  );
}
