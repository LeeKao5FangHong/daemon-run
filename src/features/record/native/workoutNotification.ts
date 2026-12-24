import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';

import { hasNativePlugin, isAndroidApp } from '@/lib/platform';

// 紀錄中的常駐通知（Android App）：更新內容、接收通知上的暫停／繼續按鈕。
// 原生端：android/app/src/main/java/app/daemonrun/WorkoutNotificationPlugin.java
export type WorkoutNotificationContent = {
  title: string;
  text: string;
  // 扣掉暫停的運動時間；系統的計時器從這裡往上數
  elapsedMs: number;
  isPaused: boolean;
  // 通知上的按鈕文字：紀錄中是「暫停」，暫停中是「繼續」
  actionLabel: string;
};

export type WorkoutNotificationAction = 'pause' | 'resume';

type WorkoutNotificationPlugin = {
  update(content: WorkoutNotificationContent): Promise<{ isShown: boolean }>;
  clear(): Promise<void>;
  addListener(
    eventName: 'action',
    listener: (event: { action: WorkoutNotificationAction }) => void,
  ): Promise<PluginListenerHandle>;
};

const WorkoutNotification = registerPlugin<WorkoutNotificationPlugin>('WorkoutNotification');

export const isWorkoutNotificationAvailable = () =>
  isAndroidApp() && hasNativePlugin('WorkoutNotification');

// 回傳是否已顯示。背景定位的前景服務還沒發出通知時為 false，稍後要再試
export async function updateWorkoutNotification(
  content: WorkoutNotificationContent,
): Promise<boolean> {
  try {
    return (await WorkoutNotification.update(content)).isShown;
  } catch {
    return false;
  }
}

export function clearWorkoutNotification() {
  void WorkoutNotification.clear().catch(() => undefined);
}

// 回傳停止監聽的函式
export function onWorkoutNotificationAction(
  listener: (action: WorkoutNotificationAction) => void,
): () => void {
  const handle = WorkoutNotification.addListener('action', ({ action }) => listener(action));
  return () => {
    void handle.then((item) => item.remove()).catch(() => undefined);
  };
}
