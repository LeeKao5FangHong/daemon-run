import type { ComponentProps, ReactNode } from 'react';

import { Button } from './Button';

type EmptyStateProps = {
  icon?: ReactNode;
  title: string;
  description: string;
  // 沒給就不顯示按鈕
  actionLabel?: string;
  actionVariant?: ComponentProps<typeof Button>['variant'];
  onAction?: () => void;
};

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  actionVariant = 'primary',
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      {icon}
      <h2 className="text-title">{title}</h2>
      <p className="text-body text-muted">{description}</p>
      {actionLabel && (
        <Button variant={actionVariant} size="l" onClick={onAction} className="mt-3">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
