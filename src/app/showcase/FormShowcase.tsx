import { useState } from 'react';

import { Checkbox } from '@/components/Checkbox';
import { SelectField } from '@/components/SelectField';
import { Switch } from '@/components/Switch';
import { TextField } from '@/components/TextField';
import { zhTW } from '@/locales/zh-TW';

import { ShowcaseSection } from './ShowcaseSection';

export function FormShowcase() {
  const [isReminderOn, setIsReminderOn] = useState(true);
  const text = zhTW.showcase.form;
  const options = Object.entries(zhTW.activityType).map(([value, label]) => ({ value, label }));

  return (
    <ShowcaseSection title={zhTW.showcase.sections.form}>
      <div className="flex w-full max-w-80 flex-col gap-4">
        <TextField label={text.nickname} placeholder={text.nicknameHint} />
        <TextField label={text.nickname} defaultValue="daemon" validLabel={text.valid} />
        <TextField label={text.nickname} error={text.error} />
        <TextField label={text.nickname} placeholder={text.nicknameHint} disabled />
        <SelectField
          label={text.activity}
          placeholder={text.choose}
          options={options}
          defaultValue=""
        />
        <SelectField label={text.activity} options={options} disabled />
        <Switch label={text.reminder} isChecked={isReminderOn} onChange={setIsReminderOn} />
        <Switch label={text.reminder} isChecked={false} onChange={setIsReminderOn} disabled />
        <Checkbox label={text.agree} defaultChecked />
        <Checkbox label={text.agree} error={text.error} />
        <Checkbox label={text.agree} disabled />
      </div>
    </ShowcaseSection>
  );
}
