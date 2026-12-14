import { zodResolver } from '@hookform/resolvers/zod';
import type { ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { useErrorToast } from '@/components/useErrorToast';
import { AlertIcon } from '@/components/icons/AlertIcon';
import { PasswordLockIcon } from '@/components/icons/PasswordLockIcon';
import { MailIcon } from '@/components/icons/MailIcon';
import { UserIcon } from '@/components/icons/UserIcon';
import { Button } from '@/components/Button';
import { PasswordInput } from '@/components/PasswordInput';
import { SubmitButton } from '@/components/SubmitButton';
import { TextField } from '@/components/TextField';
import { zhTW } from '@/locales/zh-TW';

import { registerAccountSchema, type RegisterAccountFormValues } from '@/features/user/schemas';

import { PasswordRuleList } from './PasswordRuleList';

type RegisterAccountFormProps = {
  onSubmit: (values: Omit<RegisterAccountFormValues, 'confirmPassword'>) => void;
  isSubmitting?: boolean;
  // 後端回應信箱已註冊時由頁面傳入（AC-AUTH-03）
  isEmailTaken?: boolean;
  onGoToLogin: () => void;
  onChangeEmail: () => void;
  // 按鈕下方的內容，例如「已有帳號？登入」；不佔高度，按鈕位置不受影響
  footer?: ReactNode;
};

const text = zhTW.auth;

// 註冊第一步：暱稱、信箱、密碼、確認密碼（FR-AUTH-01、04、05）。
// 只負責欄位與驗證，送出後由頁面呼叫 API；離開欄位後才顯示錯誤，之後隨輸入更新。
export function RegisterAccountForm({
  onSubmit,
  isSubmitting = false,
  isEmailTaken = false,
  onGoToLogin,
  onChangeEmail,
  footer,
}: RegisterAccountFormProps) {
  const {
    register,
    handleSubmit,
    setFocus,
    control,
    formState: { errors, isValid },
  } = useForm<RegisterAccountFormValues>({
    resolver: zodResolver(registerAccountSchema),
    mode: 'onTouched',
    defaultValues: { nickname: '', email: '', password: '', confirmPassword: '' },
  });

  const [password, confirmPassword] = useWatch({ control, name: ['password', 'confirmPassword'] });

  function handleChangeEmail() {
    onChangeEmail();
    setFocus('email', { shouldSelect: true });
  }

  useErrorToast(isEmailTaken ? text.register.emailTaken : undefined);

  return (
    <form
      noValidate
      onSubmit={handleSubmit(({ confirmPassword: _confirm, ...values }) => onSubmit(values))}
      // 這一頁的錯誤訊息放在該欄框線上、浮起的欄位名稱右邊 8 px（--error-x = 名稱右緣 + 8），
      // 樣子同浮起的名稱；欄位間距維持一行紅字加上下各 2 px
      className="flex w-full flex-col items-center gap-(--field-gap) [--field-gap:calc(var(--text-caption)*1.4+4px)] max-md:flex-1 [&>div]:relative [&_[data-field-error]]:absolute [&_[data-field-error]]:top-0 [&_[data-field-error]]:left-(--error-x,84px) [&_[data-field-error]]:mt-0 [&_[data-field-error]]:-translate-y-1/2 [&_[data-field-error]]:gap-1 [&_[data-field-error]]:rounded-full [&_[data-field-error]]:bg-error-soft [&_[data-field-error]]:px-1 [&_[data-field-error]]:whitespace-nowrap [&_[data-field-error]>span]:flex [&_[data-field-error]>span]:items-center [&_[data-field-error]_svg]:static [&_[data-field-error]_svg]:mr-1 [&_[data-field-error]_svg]:translate-y-0 [&_[data-field-error]_svg]:self-center"
    >
      <TextField
        floatingLabel
        startIcon={<UserIcon className="size-5.5" />}
        label={zhTW.user.fields.nickname}
        autoComplete="nickname"
        error={errors.nickname?.message}
        {...register('nickname')}
      />
      <TextField
        floatingLabel
        label={text.fields.email}
        startIcon={<MailIcon className="size-5.5" />}
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register('email')}
      />
      {isEmailTaken && (
        <div
          role="alert"
          className="mt-[calc(2px-var(--field-gap))] mb-[calc(2px-var(--field-gap))] flex w-full max-w-80 flex-col items-center gap-3"
        >
          <p className="text-body font-bold text-error">
            <span className="relative">
              <AlertIcon className="absolute top-1/2 right-full mr-1 size-4 -translate-y-1/2" />
              {text.register.emailTaken}
            </span>
          </p>
          <p className="text-center text-body">{text.register.emailTakenDescription}</p>
          <div className="flex gap-3">
            <Button size="pill" onClick={onGoToLogin}>
              {text.register.goToLogin}
            </Button>
            <Button size="pill" variant="white" onClick={handleChangeEmail}>
              {text.register.changeEmail}
            </Button>
          </div>
        </div>
      )}
      <PasswordInput
        floatingLabel
        label={text.fields.password}
        startIcon={<PasswordLockIcon className="size-5.5" />}
        autoComplete="new-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <PasswordInput
        floatingLabel
        label={text.fields.confirmPassword}
        // 名稱是四個字，紅字要再往右
        className="[--error-x:112px]"
        startIcon={<PasswordLockIcon className="size-5.5" />}
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />
      <PasswordRuleList password={password} confirmPassword={confirmPassword} />
      <div className="flex w-full flex-col items-center max-md:mt-auto">
        <SubmitButton size="xl" disabled={!isValid || isEmailTaken} isSubmitting={isSubmitting}>
          {text.register.next}
        </SubmitButton>
        {footer && <div className="h-0 *:pt-3">{footer}</div>}
      </div>
    </form>
  );
}
