-- 通知保留 90 天後自動清除（NFR-NOTI-05）。查詢端另有過濾，排程只負責刪除資料。
create extension if not exists pg_cron;

select cron.schedule(
  'purge-old-notifications',
  '0 19 * * *', -- UTC 19:00 = 台北 03:00
  $$delete from public.notifications where created_at < now() - interval '90 days'$$
);
