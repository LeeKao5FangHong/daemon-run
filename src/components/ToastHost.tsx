import { useSyncExternalStore } from 'react';

import { dismissToast, getToast, subscribeToast } from '@/lib/toastStore';

import { Toast } from './Toast';

export function ToastHost() {
  const message = useSyncExternalStore(subscribeToast, getToast);

  return <Toast message={message} onDismiss={dismissToast} />;
}
