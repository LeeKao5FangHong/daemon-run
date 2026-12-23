-- 通知的排程（40-notify-email-weekly-summary design.md「排程入口」；NFR-NOTI-01）：
-- pg_cron 經 pg_net 呼叫 api 函式的內部路由。
-- - 每 5 分鐘：寄出佇列裡的通知信（POST .../internal/jobs/dispatch-emails）
-- - 每小時整點：建立週一 08:00 的每週摘要（POST .../internal/jobs/weekly-summaries）
-- 網址與密鑰放在 Vault，每個環境各自設定一次（supabase/README.md「通知排程」），所以 dev、verify、
-- 本機共用這份 migration。還沒設定時排程照常執行，只是不送出請求。

create extension if not exists pg_net with schema extensions;

-- 讀 Vault 的 jobs_base_url（例如 https://<ref>.supabase.co/functions/v1/api/v1/internal/jobs）與 jobs_secret，
-- 以 Authorization: Bearer 呼叫 p_job。回傳 pg_net 的請求 id；沒設定時回傳 null。
create function internal.call_notification_job(p_job text)
returns bigint
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_base_url text;
  v_secret text;
begin
  select s.decrypted_secret into v_base_url from vault.decrypted_secrets s where s.name = 'jobs_base_url';
  select s.decrypted_secret into v_secret from vault.decrypted_secrets s where s.name = 'jobs_secret';
  if v_base_url is null or v_secret is null then
    raise notice 'notification jobs are not configured (vault: jobs_base_url, jobs_secret)';
    return null;
  end if;

  return net.http_post(
    url := rtrim(v_base_url, '/') || '/' || p_job,
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_secret,
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
end;
$$;

revoke all on function internal.call_notification_job(text) from public, anon, authenticated;

select cron.schedule(
  'dispatch-notification-emails',
  '*/5 * * * *',
  $$select internal.call_notification_job('dispatch-emails')$$
);

select cron.schedule(
  'create-weekly-summaries',
  '0 * * * *',
  $$select internal.call_notification_job('weekly-summaries')$$
);
