import { zhTW } from '@/locales/zh-TW';
import { ACTIVITY_TYPES, type ActivityType } from '@/types/activity';

import { ActivityIcon } from './ActivityIcon';
import { RadioGroup } from './RadioGroup';

type ActivityTypeSelectProps = {
  label: string;
  value: ActivityType;
  onChange: (activityType: ActivityType) => void;
  disabled?: boolean;
  error?: string;
};

const OPTIONS = ACTIVITY_TYPES.map((activityType) => ({
  value: activityType,
  label: zhTW.activityType[activityType],
  icon: <ActivityIcon type={activityType} />,
}));

// 選擇健走、跑步、自行車（FR-PROF-05）；標籤由使用處決定，新增紀錄也能共用
export function ActivityTypeSelect({
  label,
  value,
  onChange,
  disabled,
  error,
}: ActivityTypeSelectProps) {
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
