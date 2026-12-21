// 破個人紀錄的 App 內通知（FR-NOTI-01、02、07；40-notify-email-weekly-summary design.md「個人紀錄通知」）。
// 多項紀錄合為一則；建立失敗只記錄，不影響新增紀錄（做法同 evaluateBadges）。
import type { SupabaseClient } from '@supabase/supabase-js';

import { createNotification } from './notify.ts';
import type { BrokenRecord } from './personalRecords.ts';
import { RECORD_LABELS } from './weeklySummaryText.ts';

export async function notifyBrokenRecords(
  admin: SupabaseClient,
  userId: string,
  activityId: string,
  broken: BrokenRecord[],
): Promise<void> {
  if (broken.length === 0) return;
  try {
    await createNotification(admin, {
      userId,
      type: 'personal_record',
      title: '破個人紀錄了！',
      body: `這次運動打破了你的${broken.map((record) => RECORD_LABELS[record]).join('、')}紀錄`,
      link: `/history/${activityId}`,
    });
  } catch (error) {
    console.error('personal record notification failed', error);
  }
}
