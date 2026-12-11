import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';

import { PasswordInput } from '@/components/PasswordInput';
import { SubmitButton } from '@/components/SubmitButton';
import { PasswordRuleList } from '@/features/user/components/auth/PasswordRuleList';
import { changePasswordSchema, type ChangePasswordFormValues } from '@/features/user/schemas';
import { zhTW } from '@/locales/zh-TW';
import type { ChangePasswordRequest } from '@/types/api/auth';

type ChangePasswordFormProps = {
  onSubmit: (values: ChangePasswordRequest) => void;
  isSubmitting?: boolean;
  // 後端回目前密碼錯誤時顯示在「目前密碼」欄下方（AC-ACC-01）
  currentPasswordError?: string;
};

const text = zhTW.user.account;

// 修改密碼：目前密碼、新密碼、確認新密碼與密碼規則清單（FR-ACC-01、NFR-ACC-01）
export function ChangePasswordForm({
  onSubmit,
  isSubmitting = false,
  currentPasswordError,
}: ChangePasswordFormProps) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isValid },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    mode: 'onTouched',
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const [newPassword, confirmPassword] = useWatch({
    control,
    name: ['newPassword', 'confirmPassword'],
  });

  return (
    <form
      noValidate
      onSubmit={handleSubmit(({ currentPassword, newPassword: value }) =>
        onSubmit({ currentPassword, newPassword: value }),
      )}
      className="flex w-full flex-col gap-4"
    >
      <PasswordInput
        label={text.currentPassword}
        autoComplete="current-password"
        error={errors.currentPassword?.message ?? currentPasswordError}
        {...register('currentPassword')}
      />
      <PasswordInput
        label={text.newPassword}
        autoComplete="new-password"
        error={errors.newPassword?.message}
        {...register('newPassword')}
      />
      <PasswordInput
        label={text.confirmNewPassword}
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />
      <PasswordRuleList password={newPassword} confirmPassword={confirmPassword} />
      <SubmitButton className="self-center" disabled={!isValid} isSubmitting={isSubmitting}>
        {text.submitPassword}
      </SubmitButton>
    </form>
  );
}
