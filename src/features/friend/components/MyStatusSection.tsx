import { useState } from 'react';

import { CollapsibleCard } from '@/components/CollapsibleCard';
import { ErrorState } from '@/components/ErrorState';
import { PencilIcon } from '@/components/icons/PencilIcon';
import { LoadingState } from '@/components/LoadingState';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';
import type { DisplayKey, ProfileDisplay } from '@/types/api/friends';

import type { MyStats } from '../api';
import { useMyDisplay, useMyStats, useSaveMyDisplay } from '../hooks/useFriends';
import { itemLabel, ProfileDisplayEditor } from './ProfileDisplayEditor';

const text = zhTW.friend.status;

function valueOf(key: DisplayKey, display: ProfileDisplay, stats: MyStats): string {
  switch (key) {
    case 'character':
      return zhTW.friend.characterValue;
    case 'lastSeen':
      return zhTW.friend.lastSeen.today;
    case 'badges':
      return zhTW.friend.badgesValue(stats.badgeCount);
    case 'activeDays':
      return zhTW.friend.daysValue(stats.activeDays[display.activityType]);
  }
}

function StatusContent({ isEditing, onDone }: { isEditing: boolean; onDone: () => void }) {
  const display = useMyDisplay();
  const stats = useMyStats();
  const save = useSaveMyDisplay();

  if (display.isError || stats.isError) {
    return (
      <ErrorState
        title={text.loadFailedTitle}
        onRetry={() => {
          void display.refetch();
          void stats.refetch();
        }}
      />
    );
  }
  if (!display.data || !stats.data) return <LoadingState heightClass="min-h-24" />;

  if (isEditing) {
    return (
      <ProfileDisplayEditor
        value={display.data}
        isSaving={save.isPending}
        onCancel={onDone}
        onSave={(next) =>
          save.mutate(next, {
            onSuccess: () => {
              showToast(text.saved);
              onDone();
            },
            onError: () => showToast(text.saveFailed, 'error'),
          })
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-caption text-muted">{text.hint}</p>
      <p className="text-small">
        <span className="text-muted">{text.typeLabel}：</span>
        <span className="font-bold">{zhTW.activityType[display.data.activityType]}</span>
      </p>
      <ul aria-label={text.itemsLabel} className="flex flex-col gap-2">
        {display.data.items.map((item) => (
          <li
            key={item.key}
            className={`flex items-center justify-between gap-2 rounded-card border-2 border-line px-3 py-2 ${item.visible ? 'bg-surface' : 'bg-surface-hover text-muted'}`}
          >
            <span className="text-small font-bold">
              {itemLabel(item.key, display.data.activityType)}
            </span>
            <span className="text-small">
              {item.visible ? valueOf(item.key, display.data, stats.data) : text.hidden}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// 設定頁的「我的個人狀態」（FR-FRND-15）：顯示好友看到的樣子，右上角筆圖示進入編輯
export function MyStatusSection() {
  const [isEditing, setIsEditing] = useState(false);

  return (
    <CollapsibleCard
      title={text.title}
      isLazy
      action={
        <button
          type="button"
          aria-label={text.edit}
          aria-pressed={isEditing}
          onClick={() => setIsEditing(!isEditing)}
          className={`focus-ring press-bounce flex size-11 cursor-pointer items-center justify-center rounded-full ${isEditing ? 'bg-primary text-surface' : ''}`}
        >
          <PencilIcon />
        </button>
      }
    >
      <StatusContent isEditing={isEditing} onDone={() => setIsEditing(false)} />
    </CollapsibleCard>
  );
}
