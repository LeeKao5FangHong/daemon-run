import { zodResolver } from '@hookform/resolvers/zod';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { PasswordLockIcon } from '@/components/icons/PasswordLockIcon';
import { MailIcon } from '@/components/icons/MailIcon';
import { UserIcon } from '@/components/icons/UserIcon';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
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
  // 從「已寄送」畫面按「上一步」回來時，保留原本填的暱稱與信箱（密碼不保留）
  initialValues?: { nickname: string; email: string };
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
  initialValues,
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
    defaultValues: {
      nickname: initialValues?.nickname ?? '',
      email: initialValues?.email ?? '',
      password: '',
      confirmPassword: '',
    },
  });

  const [password, confirmPassword] = useWatch({ control, name: ['password', 'confirmPassword'] });

  // 關掉提示窗後紅字還在，改了信箱才清掉；信箱再被擋時提示窗要再跳出來
  const [isDialogClosed, setIsDialogClosed] = useState(false);
  if (!isEmailTaken && isDialogClosed) setIsDialogClosed(false);

  function handleChangeEmail() {
    onChangeEmail();
    setFocus('email', { shouldSelect: true });
  }

  function handleCloseDialog() {
    setIsDialogClosed(true);
    setFocus('email', { shouldSelect: true });
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit(({ confirmPassword: _confirm, ...values }) => onSubmit(values))}
      // 這一頁的錯誤訊息放在該欄框線上、浮起的欄位名稱右邊 8 px（--error-x = 名稱右緣 + 8），
      // 樣子同浮起的名稱；欄位間距維持一行紅字加上下各 2 px
      className="flex w-full flex-col items-center gap-(--field-gap) [--field-gap:min(calc(var(--text-caption)*1.4+4px),calc(0.625rem+var(--squeeze)*0.0504))] max-md:flex-1 [&>div]:relative [&_[data-field-error]]:absolute [&_[data-field-error]]:top-0 [&_[data-field-error]]:left-(--error-x,84px) [&_[data-field-error]]:mt-0 [&_[data-field-error]]:-translate-y-1/2 [&_[data-field-error]]:gap-1 [&_[data-field-error]]:rounded-full [&_[data-field-error]]:bg-error-soft [&_[data-field-error]]:px-1 [&_[data-field-error]]:whitespace-nowrap [&_[data-field-error]>span]:flex [&_[data-field-error]>span]:items-center [&_[data-field-error]_svg]:static [&_[data-field-error]_svg]:mr-1 [&_[data-field-error]_svg]:translate-y-0 [&_[data-field-error]_svg]:self-center"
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
        // 信箱已註冊的紅字跟格式錯誤用同一個位置與樣式；改了信箱就清掉
        error={errors.email?.message ?? (isEmailTaken ? text.register.emailTaken : undefined)}
        {...register('email', { onChange: () => isEmailTaken && onChangeEmail() })}
      />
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
      <div className="flex w-full shrink-0 flex-col items-center max-md:mt-auto">
        <SubmitButton size="xl" disabled={!isValid || isEmailTaken} isSubmitting={isSubmitting}>
          {text.register.next}
        </SubmitButton>
        {footer && <div className="h-0 *:pt-3">{footer}</div>}
      </div>
      <Dialog
        isOpen={isEmailTaken && !isDialogClosed}
        title={text.register.emailTaken}
        description={text.register.emailTakenDescription}
        tone="warning"
        onClose={handleCloseDialog}
      >
        <Button variant="white" size="dialog" onClick={handleChangeEmail}>
          {text.register.changeEmail}
        </Button>
        <Button size="dialog" onClick={onGoToLogin}>
          {text.register.goToLogin}
        </Button>
      </Dialog>
    </form>
  );
}
