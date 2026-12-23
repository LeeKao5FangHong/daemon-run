import { useSyncExternalStore } from 'react';

import { dismissToast, getToast, getToastTone, subscribeToast } from '@/lib/toastStore';

import { Toast } from './Toast';

export function ToastHost() {
  const message = useSyncExternalStore(subscribeToast, getToast);
  const tone = useSyncExternalStore(subscribeToast, getToastTone);

  return <Toast message={message} tone={tone} onDismiss={dismissToast} />;
}
