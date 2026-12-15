import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';

import { SelectField } from '@/components/SelectField';
import { SubmitButton } from '@/components/SubmitButton';
import { TextField } from '@/components/TextField';
import { TimezoneSelect } from '@/features/user/components/TimezoneSelect';
import { WeightInput } from '@/features/user/components/WeightInput';
import { profileFormSchema, type ProfileFormValues } from '@/features/user/schemas';
import { zhTW } from '@/locales/zh-TW';
import type { UpdateProfileRequest } from '@/types/api/account';
import { genderSchema, type UnitSystem } from '@/types/enums';

// 舊帳號的性別、身高可能是 null（types/api/account.ts），表單先留空讓使用者補填
export type ProfileFormDefaults = Omit<ProfileFormValues, 'gender' | 'heightCm'> & {
  gender: ProfileFormValues['gender'] | null;
  heightCm: number | null;
};

type ProfileFormProps = {
  defaultValues: ProfileFormDefaults;
  // 體重依單位偏好顯示 kg 或 lb，存的一律是 kg
  unitSystem: UnitSystem;
  // 只帶有改動的欄位（30-profile-preferences design.md「只送要改的欄位」）
  onSubmit: (changes: UpdateProfileRequest) => void;
  isSubmitting?: boolean;
  // false 時欄位全部鎖住，也沒有儲存按鈕
  isEditing: boolean;
};

const GENDER_OPTIONS = genderSchema.options.map((gender) => ({
  value: gender,
  label: zhTW.gender[gender],
}));

const FIELDS = ['nickname', 'gender', 'heightCm', 'weightKg', 'timezone'] as const;

function changedFields(values: ProfileFormValues, defaults: ProfileFormDefaults) {
  const changes: UpdateProfileRequest = {};
  for (const field of FIELDS) {
    const value = field === 'nickname' ? values.nickname.trim() : values[field];
    if (value !== defaults[field]) Object.assign(changes, { [field]: value });
  }
  return changes;
}

// 個人資料：暱稱、性別、身高、體重、時區（FR-PROF-01、03，AC-PROF-03）
export function ProfileForm({
  defaultValues,
  unitSystem,
  onSubmit,
  isSubmitting = false,
  isEditing,
}: ProfileFormProps) {
  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isValid },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    mode: 'onTouched',
    defaultValues: {
      ...defaultValues,
      gender: defaultValues.gender ?? undefined,
      heightCm: defaultValues.heightCm ?? undefined,
    },
  });
  const values = useWatch({ control }) as ProfileFormValues;
  const hasChanges = Object.keys(changedFields(values, defaultValues)).length > 0;

  return (
    <form
      noValidate
      onSubmit={handleSubmit((submitted) => onSubmit(changedFields(submitted, defaultValues)))}
      className="@container w-full"
    >
      {/* 放得下兩欄時一行兩個欄位 */}
      <fieldset
        disabled={!isEditing}
        className="grid min-w-0 content-start gap-4 *:max-w-none @xl:grid-cols-2 @xl:items-start"
      >
        <TextField
          label={zhTW.user.fields.nickname}
          autoComplete="nickname"
          error={errors.nickname?.message}
          {...register('nickname')}
        />
        <Controller
          control={control}
          name="gender"
          render={({ field }) => (
            <SelectField
              label={zhTW.user.fields.gender}
              options={GENDER_OPTIONS}
              value={field.value ?? ''}
              onChange={field.onChange}
              disabled={!isEditing}
              error={errors.gender?.message}
            />
          )}
        />
        <TextField
          label={zhTW.user.fields.heightCm}
          type="number"
          inputMode="decimal"
          error={errors.heightCm?.message}
          {...register('heightCm', { valueAsNumber: true })}
        />
        <Controller
          control={control}
          name="weightKg"
          render={({ field }) => (
            <WeightInput
              unitSystem={unitSystem}
              valueKg={field.value}
              onChangeKg={field.onChange}
              onBlur={field.onBlur}
              error={errors.weightKg?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="timezone"
          render={({ field }) => (
            <TimezoneSelect
              value={field.value}
              onChangeTimezone={field.onChange}
              disabled={!isEditing}
              error={errors.timezone?.message}
            />
          )}
        />
        {isEditing && (
          <SubmitButton
            className="justify-self-center @xl:col-span-2"
            disabled={!isValid || !hasChanges}
            isSubmitting={isSubmitting}
          >
            {zhTW.user.profile.save}
          </SubmitButton>
        )}
      </fieldset>
    </form>
  );
}
