import { zodResolver } from '@hookform/resolvers/zod';
import { useId, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';

import { PasswordLockIcon } from '@/components/icons/PasswordLockIcon';
import { MailIcon } from '@/components/icons/MailIcon';
import { FieldError } from '@/components/FieldError';
import { PasswordInput } from '@/components/PasswordInput';
import { SubmitButton } from '@/components/SubmitButton';
import { TextField } from '@/components/TextField';
import { loginSchema, type LoginFormValues } from '@/features/user/schemas';
import { zhTW } from '@/locales/zh-TW';

type LoginFormProps = {
  onSubmit: (values: LoginFormValues) => void;
  isSubmitting?: boolean;
  // 帳密錯誤：兩個欄位標紅，密碼欄下方顯示「信箱或密碼錯誤，請再試一次」（AC-AUTH-08，設計稿 23_Login_Error）
  isCredentialsInvalid?: boolean;
  // 其他錯誤（例如網路）顯示在表單上方，欄位不標紅
  errorMessage?: string;
  // 放在密碼欄與登入按鈕之間，例如「忘記密碼？」連結（設計稿 03_Login）；表單本身不依賴路由
  passwordAction?: ReactNode;
};

const text = zhTW.auth;

// 信箱與密碼登入（FR-AUTH-06）。只負責欄位與送出，呼叫 API 與導頁由頁面處理
export function LoginForm({
  onSubmit,
  isSubmitting = false,
  isCredentialsInvalid = false,
  errorMessage,
  passwordAction,
}: LoginFormProps) {
  const errorId = useId();
  const passwordId = useId();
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
      <TextField
        floatingLabel
        label={text.fields.email}
        startIcon={<MailIcon className="size-5.5" />}
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        invalid={isCredentialsInvalid}
        // 信箱欄也讀出密碼欄下方的錯誤；`-error` 是 TextField 產生錯誤 id 的規則
        aria-describedby={isCredentialsInvalid ? `${passwordId}-error` : undefined}
        {...register('email')}
      />
      <PasswordInput
        floatingLabel
        label={text.fields.password}
        startIcon={<PasswordLockIcon className="size-5.5" />}
        autoComplete="current-password"
        id={passwordId}
        error={errors.password?.message ?? (isCredentialsInvalid ? text.login.failed : undefined)}
        // 帳密錯誤時頁面上方已有失敗提示，不重複跳
        isErrorToastOff={isCredentialsInvalid && !errors.password}
        {...register('password')}
      />
      {/* 整張表單的錯誤放在最後一個輸入框下方；role="alert" 讓螢幕閱讀器讀出 */}
      {/* -mt-4 抵掉表單的間距，訊息距離輸入框 8px */}
      <div role="alert" className="-mt-4 w-full max-w-80 empty:hidden">
        {errorMessage && <FieldError id={errorId} message={errorMessage} />}
      </div>
      {passwordAction && <div className="flex w-full max-w-80 justify-end">{passwordAction}</div>}
      <SubmitButton size="xl" disabled={!isValid} isSubmitting={isSubmitting}>
        {text.login.submit}
      </SubmitButton>
    </form>
  );
}
