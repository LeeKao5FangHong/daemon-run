import { useEffect, useRef } from 'react';

import { formatDistanceKm } from '@/lib/formatActivity';
import { zhTW } from '@/locales/zh-TW';
import type { ActivityType } from '@/types/activity';

import {
  clearWorkoutNotification,
  isWorkoutNotificationAvailable,
  onWorkoutNotificationAction,
  updateWorkoutNotification,
  type WorkoutNotificationContent,
} from '../native/workoutNotification';

// 距離每多 10 公尺更新一次通知（顯示到小數第二位公里）
const DISTANCE_STEP_M = 10;
// 前景服務的通知還沒出現時多久再試；平常也定期重發一次，和計時器對齊
const RETRY_MS = 2_000;
const REFRESH_MS = 30_000;

function formatClock(totalSec: number): string {
  return [Math.floor(totalSec / 3600), Math.floor(totalSec / 60) % 60, totalSec % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}

type NotificationInput = {
  activityType: ActivityType;
  isPaused: boolean;
  distanceM: number | null;
  elapsedMs: number;
};

export function workoutNotificationContent({
  activityType,
  isPaused,
  distanceM,
  elapsedMs,
}: NotificationInput): WorkoutNotificationContent {
  const copy = zhTW.workout.notification;
  const activity = zhTW.activityType[activityType];
  const km = formatDistanceKm(distanceM);
  const distance = km === null ? copy.locating : copy.distance(km);
  return {
    title: isPaused ? copy.pausedTitle(activity) : copy.recordingTitle(activity),
    // 暫停時系統的計時器停住不顯示，時間改寫在內文
    text: isPaused
      ? copy.pausedText(distance, formatClock(Math.floor(elapsedMs / 1000)))
      : distance,
    elapsedMs,
    isPaused,
    actionLabel: isPaused ? zhTW.workout.resume : zhTW.workout.pause,
  };
}

type UseWorkoutNotificationOptions = {
  // GPS 紀錄中（背景定位的前景服務在跑）才有常駐通知
  isActive: boolean;
  activityType: ActivityType;
  isPaused: boolean;
  distanceM: number | null;
  // 讀當下扣掉暫停的運動時間（ms）。App 在背景時畫面的計時器可能停著，所以每次發通知時現算
  getElapsedMs: () => number;
  onPause: () => void;
  onResume: () => void;
};

// 紀錄中的常駐通知（#238「鎖定畫面狀態」）：運動方式、時間、距離，與暫停／繼續按鈕
export function useWorkoutNotification({
  isActive,
  activityType,
  isPaused,
  distanceM,
  getElapsedMs,
  onPause,
  onResume,
}: UseWorkoutNotificationOptions) {
  const latest = useRef({ activityType, isPaused, distanceM, getElapsedMs, onPause, onResume });
  useEffect(() => {
    latest.current = { activityType, isPaused, distanceM, getElapsedMs, onPause, onResume };
  });
  const distanceStep = distanceM === null ? null : Math.floor(distanceM / DISTANCE_STEP_M);
  const isEnabled = isActive && isWorkoutNotificationAvailable();

  useEffect(() => {
    if (!isEnabled) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let isCurrent = true;
    const send = async () => {
      const { getElapsedMs: elapsed, ...input } = latest.current;
      const isShown = await updateWorkoutNotification(
        workoutNotificationContent({ ...input, elapsedMs: elapsed() }),
      );
      if (!isCurrent) return;
      timer = setTimeout(() => void send(), isShown ? REFRESH_MS : RETRY_MS);
    };
    void send();
    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [isEnabled, isPaused, distanceStep, activityType]);

  useEffect(() => {
    if (!isEnabled) return undefined;
    const stop = onWorkoutNotificationAction((action) => {
      const { isPaused: paused, onPause: pause, onResume: resume } = latest.current;
      if (action === 'pause' && !paused) pause();
      if (action === 'resume' && paused) resume();
    });
    return () => {
      stop();
      clearWorkoutNotification();
    };
  }, [isEnabled]);
}
