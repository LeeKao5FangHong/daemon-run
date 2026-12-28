import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { PencilIcon } from '@/components/icons/PencilIcon';

import { PasswordInput } from '@/components/PasswordInput';
import { SectionTitle } from '@/components/SectionTitle';
import { SubmitButton } from '@/components/SubmitButton';
import { PasswordRuleList } from '@/features/user/components/auth/PasswordRuleList';
import { changePasswordSchema, type ChangePasswordFormValues } from '@/features/user/schemas';
import { zhTW } from '@/locales/zh-TW';
import type { ChangePasswordRequest } from '@/types/api/auth';

type ChangePasswordFormProps = {
  // 按筆之前只顯示停用的「密碼」欄；按了才展開修改密碼區域
  isEditing: boolean;
  // 密碼那一列右邊的筆：按下開始編輯，再按一次取消
  onEditToggle: () => void;
  onSubmit: (values: ChangePasswordRequest) => void;
  isSubmitting?: boolean;
  // 後端回目前密碼錯誤時顯示在「目前密碼」欄下方（AC-ACC-01）
  currentPasswordError?: string;
};

const text = zhTW.user.account;

// 修改密碼：目前密碼、新密碼、確認新密碼與密碼規則清單（FR-ACC-01、NFR-ACC-01）。
// 目前密碼滿版，右上角是編輯的筆；寬度足夠時新密碼兩欄在左、密碼規則在右側、底部比確認新密碼高 6px（沒有設計稿，暫定）
export function ChangePasswordForm({
  isEditing,
  onEditToggle,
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

  const currentLabelId = useId();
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
      className="@container flex w-full flex-col gap-4"
    >
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          {/* 看得到的欄位名稱；輸入框的名稱由隱藏的 label 提供 */}
          <span id={currentLabelId} aria-hidden="true" className="text-body">
            {isEditing ? text.enterCurrentPassword : text.password}
          </span>
          <button
            type="button"
            aria-label={text.editPassword}
            aria-pressed={isEditing}
            onClick={onEditToggle}
            className={`focus-ring press-bounce flex size-11 cursor-pointer items-center justify-center rounded-full ${isEditing ? 'bg-primary text-surface' : ''}`}
          >
            <PencilIcon />
          </button>
        </div>
        <PasswordInput
          label={isEditing ? text.enterCurrentPassword : text.password}
          hideLabel
          autoComplete="current-password"
          disabled={!isEditing}
          className="max-w-none"
          error={errors.currentPassword?.message ?? currentPasswordError}
          {...register('currentPassword')}
        />
      </div>
      {/* 按筆之後才展開修改密碼區域（#122 review） */}
      {isEditing && (
        <>
          <SectionTitle as="h3" isMobileOnly className="text-body font-bold">
            {text.changePassword}
          </SectionTitle>
          <div className="grid gap-4 @xl:grid-cols-2 @xl:items-end">
            <div className="flex flex-col gap-4">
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
            </div>
            {/* 電腦版比確認新密碼的底部高 6px（使用者指定） */}
            <div className="@xl:mb-1.5">
              <PasswordRuleList password={newPassword} confirmPassword={confirmPassword} />
            </div>
          </div>
          <SubmitButton className="self-center" disabled={!isValid} isSubmitting={isSubmitting}>
            {text.submitPassword}
          </SubmitButton>
        </>
      )}
    </form>
  );
}
