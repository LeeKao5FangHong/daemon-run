import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';

import { PasswordLockIcon } from '@/components/icons/PasswordLockIcon';
import { MailIcon } from '@/components/icons/MailIcon';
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

  return (
    <form
      noValidate
      onSubmit={handleSubmit(({ confirmPassword: _confirm, ...values }) => onSubmit(values))}
      className="flex w-full flex-col items-center gap-4"
    >
      <TextField
        floatingLabel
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
        <div role="alert" className="flex w-full max-w-80 flex-col items-center gap-3">
          <p className="text-body font-bold text-error">{text.register.emailTaken}</p>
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
        startIcon={<PasswordLockIcon className="size-5.5" />}
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />
      <PasswordRuleList password={password} confirmPassword={confirmPassword} />
      <SubmitButton size="xl" disabled={!isValid || isEmailTaken} isSubmitting={isSubmitting}>
        {text.register.next}
      </SubmitButton>
    </form>
  );
}
