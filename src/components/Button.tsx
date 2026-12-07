import type { ComponentProps } from 'react';

type ButtonProps = ComponentProps<'button'> & {
  variant?: 'primary' | 'secondary' | 'sky' | 'white' | 'danger' | 'alert';
  size?: 'xl' | 'l' | 'dialog' | 'block' | 'pill';
};

const VARIANT_CLASS = {
  primary: 'bg-lime text-primary',
  secondary: 'bg-pink text-primary',
  sky: 'bg-sky text-primary',
  white: 'bg-surface text-primary',
  // 刪除用 danger（primary 字），警告與錯誤用 alert（配色與提示圖示一致）
  danger: 'bg-rose text-primary',
  alert: 'bg-error text-surface',
};

const SIZE_CLASS = {
  xl: 'h-15 w-65.75 rounded-button border-2 text-button-xl',
  l: 'h-13 w-37.5 rounded-input border-2 text-button-l',
  dialog: 'h-13 w-33 rounded-input border-2 text-button',
  block: 'h-13 w-full max-w-85.5 rounded-input border-2 text-button',
  pill: 'h-8.5 w-31 rounded-full border-2 text-small font-bold',
};

export function Button({
  variant = 'primary',
  size = 'block',
  type = 'button',
  className = '',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`focus-ring press-bounce inline-flex max-w-full cursor-pointer items-center justify-center gap-2 border-primary enabled:hover:shadow-hover disabled:cursor-not-allowed disabled:border-disabled-line disabled:bg-disabled disabled:text-disabled-text ${SIZE_CLASS[size]} ${VARIANT_CLASS[variant]} ${className}`}
      {...props}
    />
  );
}
