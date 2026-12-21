import { BottomSheet } from '@/components/BottomSheet';
import { formatAscentM, formatDateTime, formatDistanceKm } from '@/lib/formatActivity';
import { zhTW } from '@/locales/zh-TW';
import type { ActivityType } from '@/types/activity';

import type { ActivityEdit, Mood } from '../types';

function formatValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return zhTW.stat.empty;
  switch (field) {
    case 'type':
      return zhTW.activityType[value as ActivityType];
    case 'mood':
      return zhTW.history.mood[value as Mood];
    case 'startedAt':
    case 'endedAt':
    case 'deletedAt':
      return formatDateTime(value as number);
    case 'distanceM':
      return `${formatDistanceKm(value as number)} ${zhTW.unit.km}`;
    case 'ascentM':
      return `${formatAscentM(value as number)} ${zhTW.unit.m}`;
    case 'hidden':
      return value ? zhTW.detail.yes : zhTW.detail.no;
    case 'tagNames':
      return (value as string[]).join('、') || zhTW.stat.empty;
    default:
      return String(value);
  }
}

// 編修紀錄面板（FR-DTL-04），從選單的「編修紀錄」開啟，樣式與篩選面板相同
export function EditHistorySheet({
  edits,
  onClose,
}: {
  edits: ActivityEdit[];
  onClose: () => void;
}) {
  return (
    <BottomSheet
      title={zhTW.detail.editHistory}
      closeLabel={zhTW.detail.editHistoryClose}
      onCancel={onClose}
    >
      <div data-tour="edit-history-panel">
        {edits.length === 0 ? (
          <p className="py-6 text-center text-body text-muted">{zhTW.detail.noEdits}</p>
        ) : (
          <ol className="mt-2 flex flex-col gap-3">
            {edits.map((edit) => (
              <li
                key={edit.id}
                className="rounded-card bg-surface px-4 py-3 text-small shadow-card night:bg-surface-hover"
              >
                <p className="font-bold">{formatDateTime(edit.editedAt)}</p>
                <ul className="mt-1">
                  {edit.changes.map((change) => (
                    <li key={change.field}>
                      {zhTW.detail.editFields[change.field] ?? change.field}：
                      {formatValue(change.field, change.before)} →{' '}
                      {formatValue(change.field, change.after)}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </div>
    </BottomSheet>
  );
}
