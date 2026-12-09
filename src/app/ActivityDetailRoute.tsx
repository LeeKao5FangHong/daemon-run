import { ActivityDetailPage } from '@/features/history';
import { EditRecordForm } from '@/features/record';

// 詳情頁的編輯表單屬建立紀錄功能，在這裡組起來，兩個功能不互相引用
export function ActivityDetailRoute() {
  return (
    <ActivityDetailPage
      renderEditor={(activity, close) => <EditRecordForm activity={activity} onSaved={close} />}
    />
  );
}
