import type { ComponentProps } from 'react';

import { getBrowserTimeZone, listTimeZones } from '@/lib/timezone';
import { zhTW } from '@/locales/zh-TW';

import { SelectField } from './SelectField';

type TimezoneSelectProps = Omit<
  ComponentProps<typeof SelectField>,
  'label' | 'options' | 'value' | 'defaultValue' | 'onChange'
> & {
  // IANA 時區；沒有值時預選瀏覽器時區（FR-PROF-03）
  value: string | undefined;
  onChangeTimezone: (timezone: string) => void;
};

export function TimezoneSelect({ value, onChangeTimezone, ...props }: TimezoneSelectProps) {
  const selected = value || getBrowserTimeZone();
  const timeZones = listTimeZones();
  // 部分瀏覽器的清單不含 UTC 等別名，確保目前的值一定在選項裡
  const names = timeZones.includes(selected) ? timeZones : [selected, ...timeZones];

  return (
    <SelectField
      {...props}
      label={zhTW.user.fields.timezone}
      options={names.map((name) => ({ value: name, label: name }))}
      value={selected}
      onChange={(event) => onChangeTimezone(event.target.value)}
    />
  );
}
