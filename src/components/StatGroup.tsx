import type { ComponentProps } from 'react';

import { StatValue } from './StatValue';

type Stat = ComponentProps<typeof StatValue>;

type StatGroupProps = {
  // 一行最多三項
  stats: readonly [Stat] | readonly [Stat, Stat] | readonly [Stat, Stat, Stat];
};

export function StatGroup({ stats }: StatGroupProps) {
  return (
    <div className="flex min-h-20 w-full max-w-85.5 items-center rounded-md border-2 border-primary bg-surface py-2 text-primary shadow-card">
      {stats.map((stat, index) => (
        <div
          key={stat.label}
          className={`relative flex min-w-0 flex-1 px-1 ${index > 0 ? 'before:absolute before:top-1/2 before:left-0 before:h-7 before:w-0.5 before:-translate-y-1/2 before:bg-primary' : ''}`}
        >
          <StatValue {...stat} />
        </div>
      ))}
    </div>
  );
}
