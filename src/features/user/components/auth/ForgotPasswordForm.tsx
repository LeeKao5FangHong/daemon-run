import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm } from 'react-hook-form';

import { MailIcon } from '@/components/icons/MailIcon';
import { FieldError } from '@/components/FieldError';
import { SubmitButton } from '@/components/SubmitButton';
import { TextField } from '@/components/TextField';
import { forgotPasswordSchema, type ForgotPasswordFormValues } from '@/features/user/schemas';
import { zhTW } from '@/locales/zh-TW';

type ForgotPasswordFormProps = {
  onSubmit: (values: ForgotPasswordFormValues) => void;
  isSubmitting?: boolean;
  // 從設定新密碼頁返回時帶入的信箱
  defaultEmail?: string;
  // 送出失敗（例如太頻繁、網路）顯示在表單上方
  errorMessage?: string;
};

const text = zhTW.auth;

// 忘記密碼：輸入信箱申請 6 位數驗證碼（FR-AUTH-09）。只負責欄位與送出，呼叫 API 由頁面處理
export function ForgotPasswordForm({
  onSubmit,
  isSubmitting = false,
  errorMessage,
  defaultEmail = '',
}: ForgotPasswordFormProps) {
  const errorId = useId();
  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: 'onTouched',
    defaultValues: { email: defaultEmail },
  });

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) => onSubmit(values))}
      className="flex w-full flex-col items-center gap-4"
    >
      <TextField
        floatingLabel
        label={text.fields.email}
        startIcon={<MailIcon className="size-5.5" />}
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register('email')}
      />
      {/* 整張表單的錯誤放在最後一個輸入框下方；role="alert" 讓螢幕閱讀器讀出 */}
      {/* -mt-4 抵掉表單的間距，訊息距離輸入框 8px */}
      <div role="alert" className="-mt-4 w-full max-w-80 empty:hidden">
        {errorMessage && <FieldError id={errorId} message={errorMessage} />}
      </div>
      <SubmitButton size="xl" disabled={!isValid} isSubmitting={isSubmitting}>
        {text.forgotPassword.submit}
      </SubmitButton>
    </form>
  );
}
