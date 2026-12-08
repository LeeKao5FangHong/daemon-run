import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm } from 'react-hook-form';

import { FieldError } from '@/components/FieldError';
import { PasswordInput } from '@/components/PasswordInput';
import { SubmitButton } from '@/components/SubmitButton';
import { TextField } from '@/components/TextField';
import { loginSchema, type LoginFormValues } from '@/features/user/schemas';
import { zhTW } from '@/locales/zh-TW';

type LoginFormProps = {
  onSubmit: (values: LoginFormValues) => void;
  isSubmitting?: boolean;
  // 登入失敗的訊息由頁面依 API 結果傳入，例如「信箱或密碼錯誤，請再試一次」（AC-AUTH-08）
  errorMessage?: string;
};

const text = zhTW.auth;

// 信箱與密碼登入（FR-AUTH-06）。只負責欄位與送出，呼叫 API 與導頁由頁面處理
export function LoginForm({ onSubmit, isSubmitting = false, errorMessage }: LoginFormProps) {
  const errorId = useId();
  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
    defaultValues: { email: '', password: '' },
  });

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) => onSubmit(values))}
      className="flex w-full flex-col items-center gap-4"
    >
      {/* 用 role="alert" 讓螢幕閱讀器在訊息出現時讀出 */}
      <div role="alert" className="w-full max-w-80 empty:hidden">
        {errorMessage && <FieldError id={errorId} message={errorMessage} />}
      </div>
      <TextField
        label={text.fields.email}
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register('email')}
      />
      <PasswordInput
        label={text.fields.password}
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <SubmitButton disabled={!isValid} isSubmitting={isSubmitting}>
        {text.login.submit}
      </SubmitButton>
    </form>
  );
}
