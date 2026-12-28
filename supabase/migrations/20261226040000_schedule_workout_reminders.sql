-- 運動提醒的排程：每 15 分鐘呼叫一次（POST .../internal/jobs/workout-reminders），
-- 處理剛剛過去的 15 分鐘內到點的提醒；間隔要和 supabase/functions/_shared/workoutReminder.ts 的
-- WORKOUT_REMINDER_WINDOW_MIN 一致。網址與密鑰沿用通知排程的 Vault 設定（見 20261223090000）。

select cron.schedule(
  'create-workout-reminders',
  '*/15 * * * *',
  $$select internal.call_notification_job('workout-reminders')$$
);
