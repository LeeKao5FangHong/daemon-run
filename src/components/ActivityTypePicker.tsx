import { zhTW } from '@/locales/zh-TW';
import { activityTypeSchema, type ActivityType } from '@/types/enums';

import { ActivityIcon } from './ActivityIcon';
import { RadioGroup } from './RadioGroup';

type ActivityTypePickerProps = {
  label: string;
  value: ActivityType;
  onChange: (activityType: ActivityType) => void;
  disabled?: boolean;
  error?: string;
};

const OPTIONS = activityTypeSchema.options.map((activityType) => ({
  value: activityType,
  label: zhTW.activityType[activityType],
  icon: <ActivityIcon type={activityType} />,
}));

// 以單選按鈕選擇健走、跑步、自行車（FR-PROF-05）；標籤由使用處決定，新增紀錄也能共用
export function ActivityTypePicker({
  label,
  value,
  onChange,
  disabled,
  error,
}: ActivityTypePickerProps) {
  return (
    <RadioGroup
      label={label}
      options={OPTIONS}
      value={value}
      onChange={onChange}
      disabled={disabled}
      error={error}
    />
  );
}
