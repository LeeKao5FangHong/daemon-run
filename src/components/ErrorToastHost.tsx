import { useSyncExternalStore } from 'react';

import { dismissErrorToast, getErrorToast, subscribeErrorToast } from '@/lib/errorToastStore';

import { Toast } from './Toast';

const DURATION_MS = 3000;

export function ErrorToastHost() {
  const toast = useSyncExternalStore(subscribeErrorToast, getErrorToast);
  return (
    <Toast
      message={toast?.message}
      tone="error"
      durationMs={DURATION_MS}
      position="top"
      isDropIn
      // 只有換一則時才會重新 render，每次給新函式讓 Toast 重新計時
      onDismiss={() => dismissErrorToast()}
    />
  );
}
