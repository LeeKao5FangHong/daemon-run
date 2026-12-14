import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { PasswordLockIcon } from '@/components/icons/PasswordLockIcon';
import { FieldError } from '@/components/FieldError';
import { PasswordInput } from '@/components/PasswordInput';
import { SubmitButton } from '@/components/SubmitButton';
import { resetPasswordSchema, type ResetPasswordFormValues } from '@/features/user/schemas';
import { zhTW } from '@/locales/zh-TW';

import { PasswordRuleList } from './PasswordRuleList';

type ResetPasswordFormProps = {
  onSubmit: (values: { password: string }) => void;
  isSubmitting?: boolean;
  // 送出失敗（例如網路）顯示在表單上方
  errorMessage?: string;
};

const text = zhTW.auth.resetPassword;

// 設定新密碼（FR-AUTH-10）：新密碼、確認密碼與密碼規則清單，規則同註冊（設計稿 27_New_Password、28_Password_Invalid）
export function ResetPasswordForm({
  onSubmit,
  isSubmitting = false,
  errorMessage,
}: ResetPasswordFormProps) {
  const errorId = useId();
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isValid },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    mode: 'onTouched',
    defaultValues: { password: '', confirmPassword: '' },
  });

  const [password, confirmPassword] = useWatch({ control, name: ['password', 'confirmPassword'] });

  return (
    <form
      noValidate
      onSubmit={handleSubmit(({ password: value }) => onSubmit({ password: value }))}
      className="flex w-full flex-col items-center gap-4"
    >
      <div role="alert" className="w-full max-w-80 empty:hidden">
        {errorMessage && <FieldError id={errorId} message={errorMessage} />}
      </div>
      <PasswordInput
        floatingLabel
        label={text.password}
        startIcon={<PasswordLockIcon className="size-5.5" />}
        autoComplete="new-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <PasswordInput
        floatingLabel
        label={text.confirmPassword}
        startIcon={<PasswordLockIcon className="size-5.5" />}
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />
      <PasswordRuleList password={password} confirmPassword={confirmPassword} />
      <SubmitButton size="xl" disabled={!isValid} isSubmitting={isSubmitting}>
        {text.submit}
      </SubmitButton>
    </form>
  );
}
