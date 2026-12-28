import { z } from 'zod';

// 列舉值的唯一定義。資料庫用 text 加 check 限制同一組值（21-supabase-schema design.md
// 「列舉值用 text 加 check 限制，前端用 Zod 定義」）；enums.test.ts 會比對 migration 的 check 值。

/** 02-activity/README.md Activity.type */
export const activityTypeSchema = z.enum(['walk', 'run', 'ride']);
export type ActivityType = z.infer<typeof activityTypeSchema>;

/** 02-activity/README.md Activity.source；MVP 只用 gpx、manual */
export const activitySourceSchema = z.enum(['web_gps', 'gpx', 'fit', 'healthkit', 'manual']);
export type ActivitySource = z.infer<typeof activitySourceSchema>;

/** 02-activity/README.md Activity.status */
export const activityStatusSchema = z.enum(['recording', 'ended', 'computed']);
export type ActivityStatus = z.infer<typeof activityStatusSchema>;

/** 02-activity/README.md Activity.endReason；max_duration 為到達單筆最長時長（FR-REC-22） */
export const endReasonSchema = z.enum(['manual', 'idle_auto', 'max_duration']);
export type EndReason = z.infer<typeof endReasonSchema>;

/** 01-member/README.md User.unitSystem */
export const unitSystemSchema = z.enum(['metric', 'imperial']);
export type UnitSystem = z.infer<typeof unitSystemSchema>;

/** 01-member/README.md User.gender */
export const genderSchema = z.enum(['male', 'female', 'undisclosed']);
export type Gender = z.infer<typeof genderSchema>;

/** 02-activity/README.md Activity.mood：開心、普通、難過（FR-REC-14） */
export const moodSchema = z.enum(['happy', 'neutral', 'sad']);
export type Mood = z.infer<typeof moodSchema>;

/** 02-activity/README.md EffortSnapshot.reason */
export const snapshotReasonSchema = z.enum(['initial', 'edit', 'recompute']);
export type SnapshotReason = z.infer<typeof snapshotReasonSchema>;

/** 02-activity/README.md Segment.status */
export const segmentStatusSchema = z.enum(['counted', 'idle', 'over_speed', 'signal_lost']);
export type SegmentStatus = z.infer<typeof segmentStatusSchema>;

/** 05-notification/notification.md Notification.type */
export const notificationTypeSchema = z.enum([
  'idle_check',
  'auto_ended',
  'workout_reminder',
  'weekly_goal',
  'weekly_summary',
  'personal_record',
  'ramp_up',
  'badge_earned',
  'account_security',
  // 好友催運動（#228、09-friend/friend.md FR-FRND-19）
  'friend_nudge',
  // 購買鹹酥雞（FR-NOTI-12）：付款成功或失敗，不可關
  'gem_purchase',
  // 收到好友邀請
  'friend_request',
]);
export type NotificationType = z.infer<typeof notificationTypeSchema>;

/** 05-notification/notification.md Notification.channels 的元素 */
export const notificationChannelSchema = z.enum(['in_app', 'email']);
export type NotificationChannel = z.infer<typeof notificationChannelSchema>;

/** 06-badge/badge.md Badge.category */
export const badgeCategorySchema = z.enum(['count', 'streak', 'limited']);
export type BadgeCategory = z.infer<typeof badgeCategorySchema>;

/** 06-badge/badge.md Badge.status */
export const badgeStatusSchema = z.enum(['draft', 'active', 'archived']);
export type BadgeStatus = z.infer<typeof badgeStatusSchema>;

/** 06-badge/badge.md BadgeGrantLog.action */
export const badgeGrantActionSchema = z.enum(['grant', 'revoke']);
export type BadgeGrantAction = z.infer<typeof badgeGrantActionSchema>;
