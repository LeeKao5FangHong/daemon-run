import { useState } from 'react';

import { Button } from '@/components/Button';
import { SegmentedControl } from '@/components/SegmentedControl';
import { CharacterStage } from '@/features/character';
import { Switch } from '@/components/Switch';
import { zhTW } from '@/locales/zh-TW';
import type { DisplayKey, ProfileDisplay } from '@/types/api/friends';
import type { ActivityType } from '@/types/enums';

import { moveItem } from '../rules';
import { ScaledPreview } from './ScaledPreview';
import { SortableList } from './SortableList';
import { DISPLAY_STAGE } from '../displayStage';

const text = zhTW.friend.status;

const TYPE_OPTIONS = (['walk', 'run', 'ride'] as const).map((value) => ({
  value,
  label: zhTW.activityType[value],
}));

// 各運動類型的底色（和運動紀錄的活動色一致）：只用在切換鈕選中的那一格，整個視窗不換色
const TYPE_BACKGROUND: Record<ActivityType, string> = {
  walk: 'bg-activity-walk',
  run: 'bg-activity-run',
  ride: 'bg-activity-ride',
};

const PERIOD_OPTIONS = (['day', 'dusk', 'night'] as const).map((value) => ({
  value,
  label: zhTW.friend.status.periods[value],
}));

export function itemLabel(key: DisplayKey, type: ActivityType): string {
  const items = zhTW.friend.items;
  return key === 'activeDays' ? items.activeDays(zhTW.activityType[type]) : items[key];
}

type ProfileDisplayEditorProps = {
  value: ProfileDisplay;
  isSaving?: boolean;
  onSave: (display: ProfileDisplay) => void;
  onCancel: () => void;
  // 最上面的展示區預覽（設定頁的窄卡片裡不放，避免寬度和詳情頁不同）
  hasPreview?: boolean;
};

// 編輯個人狀態（FR-FRND-15..18）：運動類型三選一、每個項目的顯示開關、拖曳排序（含上移下移按鈕）。
// 按「儲存」才生效，「取消」放棄
export function ProfileDisplayEditor({
  value,
  isSaving = false,
  onSave,
  onCancel,
  hasPreview = false,
}: ProfileDisplayEditorProps) {
  const [draft, setDraft] = useState<ProfileDisplay>(value);

  const move = (from: number, to: number) =>
    setDraft((current) => ({ ...current, items: moveItem(current.items, from, to) }));

  return (
    <form
      aria-label={text.edit}
      onSubmit={(event) => {
        event.preventDefault();
        onSave(draft);
      }}
      className="flex flex-col gap-4"
    >
      {hasPreview && (
        <>
          {/* 展示區預覽：地板依選取的運動類型換 */}
          <ScaledPreview>
            <CharacterStage
              activityType={draft.activityType}
              period={draft.period}
              {...DISPLAY_STAGE}
            />
          </ScaledPreview>
        </>
      )}
      <SegmentedControl
        label={text.typeLabel}
        options={TYPE_OPTIONS}
        isSlim
        value={draft.activityType}
        // 選中的那一格就是該運動的底色
        activeClass={`${TYPE_BACKGROUND[draft.activityType]} border-2 border-primary`}
        activeTextClass="text-ink"
        onChange={(activityType) => setDraft((current) => ({ ...current, activityType }))}
      />
      <SegmentedControl
        label={text.periodLabel}
        options={PERIOD_OPTIONS}
        isSlim
        value={draft.period}
        onChange={(period) => setDraft((current) => ({ ...current, period }))}
      />
      <p className="text-small text-muted">{text.fixed}</p>
      <div className="flex flex-col gap-1">
        <h3 className="text-[1.125rem] leading-[1.4] font-bold">{text.itemsLabel}</h3>
        <p className="text-small text-muted">{text.orderHint}</p>
      </div>
      <SortableList
        label={text.itemsLabel}
        items={draft.items}
        getKey={(item) => item.key}
        handleLabel={(item) => text.drag(itemLabel(item.key, draft.activityType))}
        onMove={move}
        renderItem={(item, index, { handle }) => {
          const name = itemLabel(item.key, draft.activityType);
          return (
            <div className="flex items-center gap-1 rounded-card border-2 border-line bg-surface px-1 py-1">
              {handle}
              <div className="min-w-0 flex-1">
                <Switch
                  label={name}
                  isChecked={item.visible}
                  onChange={(visible) =>
                    setDraft((current) => ({
                      ...current,
                      items: current.items.map((entry) =>
                        entry.key === item.key ? { ...entry, visible } : entry,
                      ),
                    }))
                  }
                />
              </div>
              <button
                type="button"
                aria-label={text.moveUp(name)}
                disabled={index === 0}
                onClick={() => move(index, index - 1)}
                className="focus-ring size-11 cursor-pointer rounded-full text-[1.125rem] leading-[1.4] font-bold disabled:cursor-default disabled:opacity-30"
              >
                ↑
              </button>
              <button
                type="button"
                aria-label={text.moveDown(name)}
                disabled={index === draft.items.length - 1}
                onClick={() => move(index, index + 1)}
                className="focus-ring size-11 cursor-pointer rounded-full text-[1.125rem] leading-[1.4] font-bold disabled:cursor-default disabled:opacity-30"
              >
                ↓
              </button>
            </div>
          );
        }}
      />
      {/* 取消與儲存各占一半，整行滿寬 */}
      <div className="flex gap-3">
        <Button
          type="button"
          variant="white"
          size="l"
          className="w-auto! min-w-0 flex-1"
          onClick={onCancel}
        >
          {text.cancel}
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="l"
          className="w-auto! min-w-0 flex-1"
          disabled={isSaving}
        >
          {text.save}
        </Button>
      </div>
    </form>
  );
}
