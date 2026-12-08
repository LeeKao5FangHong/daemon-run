// 清單與圖鑑共用的紀錄文字（NFR-HIST-02）
import { formatKcal, formatPace, formatSpeedKmh } from '@/lib/formatActivity';
import { zhTW } from '@/locales/zh-TW';

import type { ActivitySummary } from './types';

export function formatKcalText(kcal: number): string {
  return `${formatKcal(kcal)} ${zhTW.unit.kcal}`;
}

// 自行車顯示平均速度，健走與跑步顯示平均配速
export function formatRate({ type, avgSpeedMps }: ActivitySummary): string {
  const value = type === 'ride' ? formatSpeedKmh(avgSpeedMps) : formatPace(avgSpeedMps);
  if (value === null) return zhTW.stat.empty;
  return `${value} ${type === 'ride' ? zhTW.unit.speed : zhTW.unit.pace}`;
}
