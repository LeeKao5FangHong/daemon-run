import { useState, type ComponentProps } from 'react';

import { zhTW } from '@/locales/zh-TW';

import { EyeIcon } from './icons/EyeIcon';
import { EyeOffIcon } from './icons/EyeOffIcon';
import { TextField } from './TextField';

type PasswordInputProps = Omit<ComponentProps<typeof TextField>, 'type' | 'endAdornment'>;

// 密碼欄位，預設隱藏，可切換顯示（auth.md 元件表）
export function PasswordInput({ disabled, ...props }: PasswordInputProps) {
  const [isVisible, setIsVisible] = useState(false);
  const text = zhTW.auth.password;

  return (
    <TextField
      {...props}
      disabled={disabled}
      type={isVisible ? 'text' : 'password'}
      endAdornment={
        <button
          type="button"
          aria-label={text.show}
          aria-pressed={isVisible}
          disabled={disabled}
          onClick={() => setIsVisible((visible) => !visible)}
          className="focus-ring inline-flex size-10 cursor-pointer items-center justify-center rounded-full text-primary disabled:cursor-not-allowed disabled:text-disabled-text"
        >
          {/* 圖示表示目前狀態：密碼藏著是閉眼，看得到是開眼 */}
          {isVisible ? <EyeIcon className="size-5" /> : <EyeOffIcon className="size-5" />}
        </button>
      }
    />
  );
}
