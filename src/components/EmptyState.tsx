import type { ReactNode } from 'react';

import { Button } from './Button';

type EmptyStateProps = {
  icon?: ReactNode;
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
};

export function EmptyState({ icon, title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      {icon}
      <h2 className="text-title">{title}</h2>
      <p className="text-body text-muted">{description}</p>
      <Button size="l" onClick={onAction} className="mt-3">
        {actionLabel}
      </Button>
    </div>
  );
}
