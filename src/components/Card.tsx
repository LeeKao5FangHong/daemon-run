import { useId, type ReactNode } from 'react';

import { FieldError } from './FieldError';

type CardProps = {
  children: ReactNode;
  // 有 onClick 時整張卡片是按鈕
  onClick?: () => void;
  disabled?: boolean;
  error?: string;
  className?: string;
};

const BASE_CLASS = 'flex w-full flex-col gap-3 rounded-card border-2 p-4 text-left shadow-card';

export function Card({ children, onClick, disabled = false, error, className = '' }: CardProps) {
  const errorId = useId();
  const colorClass = error ? 'border-error bg-error-soft' : 'border-primary bg-surface';

  return (
    <div className={`w-full max-w-85.5 ${className}`}>
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          disabled={disabled}
          aria-describedby={error ? errorId : undefined}
          className={`focus-ring press-bounce cursor-pointer enabled:hover:shadow-hover disabled:cursor-not-allowed disabled:border-disabled-line disabled:bg-disabled-soft disabled:text-disabled-text ${BASE_CLASS} ${colorClass}`}
        >
          {children}
        </button>
      ) : (
        <div className={`${BASE_CLASS} ${colorClass}`}>{children}</div>
      )}
      {error && <FieldError id={errorId} message={error} />}
    </div>
  );
}
