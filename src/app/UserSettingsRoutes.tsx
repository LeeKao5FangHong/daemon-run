import { lazy, Suspense } from 'react';

import { LoadingState } from '@/components/LoadingState';

const ProfilePage = lazy(() =>
  import('@/features/user/components/profile/ProfilePage').then((m) => ({
    default: m.ProfilePage,
  })),
);
const PreferencesPage = lazy(() =>
  import('@/features/user/components/preferences/PreferencesPage').then((m) => ({
    default: m.PreferencesPage,
  })),
);

// 個人資料與偏好設定依路由分割載入（30-profile-preferences tasks 4.7）
export function ProfileRoute() {
  return (
    <Suspense fallback={<LoadingState />}>
      <ProfilePage />
    </Suspense>
  );
}

export function PreferencesRoute() {
  return (
    <Suspense fallback={<LoadingState />}>
      <PreferencesPage />
    </Suspense>
  );
}
