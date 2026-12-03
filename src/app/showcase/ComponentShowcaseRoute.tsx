import { lazy, Suspense } from 'react';

import { LoadingState } from '@/components/LoadingState';

const ComponentShowcasePage = lazy(() =>
  import('./ComponentShowcasePage').then((m) => ({ default: m.ComponentShowcasePage })),
);

// 展示頁依路由分割載入
export function ComponentShowcaseRoute() {
  return (
    <Suspense fallback={<LoadingState />}>
      <ComponentShowcasePage />
    </Suspense>
  );
}
