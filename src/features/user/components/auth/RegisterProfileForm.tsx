import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { SelectField } from '@/components/SelectField';
import { SubmitButton } from '@/components/SubmitButton';
import { TextField } from '@/components/TextField';
import { WeightInput } from '@/features/user/components/WeightInput';
import { registerProfileSchema, type RegisterProfileFormValues } from '@/features/user/schemas';
import { getBrowserTimeZone } from '@/lib/timezone';
import { zhTW } from '@/locales/zh-TW';
import { genderSchema } from '@/types/enums';
import { ACCOUNT_DOCUMENTS, type LegalDocument } from '@/types/legal';

import { ConsentCheckboxes } from '../consent/ConsentCheckboxes';

type RegisterProfileFormProps = {
  onSubmit: (values: RegisterProfileFormValues & { timezone: string }) => void;
  isSubmitting?: boolean;
};

const GENDER_OPTIONS = genderSchema.options.map((gender) => ({
  value: gender,
  label: zhTW.gender[gender],
}));

// 註冊第二步「建立角色」：性別、身高、體重皆必填，時區由瀏覽器自動帶入（FR-AUTH-02、05）。
// 新帳號還沒有單位偏好，體重一律以 kg 輸入。兩份條款都勾選才能送出，信箱與 Google 註冊都走這裡（FR-AUTH-23）。
export function RegisterProfileForm({ onSubmit, isSubmitting = false }: RegisterProfileFormProps) {
  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isValid },
  } = useForm<RegisterProfileFormValues>({
    resolver: zodResolver(registerProfileSchema),
    mode: 'onTouched',
  });
  const [agreed, setAgreed] = useState<LegalDocument[]>([]);
  const isAgreed = ACCOUNT_DOCUMENTS.every((document) => agreed.includes(document));

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) => onSubmit({ ...values, timezone: getBrowserTimeZone() }))}
      // 手機版讓按鈕和欄位都直接參與外層排版，欄位以上整組置中、按鈕固定在下方
      className="flex w-full flex-col items-center gap-4 max-md:contents"
    >
      <div className="flex w-full flex-col items-center gap-[clamp(0.5rem,1.8dvh,1rem)]">
        <Controller
          control={control}
          name="gender"
          render={({ field }) => (
            // 設計稿 05_CharacterSetup：性別用下拉選單
            <SelectField
              floatingLabel
              label={zhTW.user.fields.gender}
              options={GENDER_OPTIONS}
              value={field.value ?? ''}
              onChange={field.onChange}
              error={errors.gender?.message}
            />
          )}
        />
        <TextField
          floatingLabel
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
              floatingLabel
              unitSystem="metric"
              valueKg={field.value}
              onChangeKg={field.onChange}
              onBlur={field.onBlur}
              error={errors.weightKg?.message}
            />
          )}
        />
        <ConsentCheckboxes documents={ACCOUNT_DOCUMENTS} agreed={agreed} onChange={setAgreed} />
      </div>
      <SubmitButton
        size="xl"
        className="shrink-0 max-md:mt-auto"
        disabled={!isValid || !isAgreed}
        isSubmitting={isSubmitting}
      >
        {zhTW.auth.profile.submit}
      </SubmitButton>
    </form>
  );
}
