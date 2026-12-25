-- 個人存取金鑰到期提醒的排程（#252）：每天 01:00（UTC，台北 09:00）呼叫 api 函式的內部路由，
-- 金鑰到期前 3 天發一則 App 內安全通知。沿用 20261223090000 的 internal.call_notification_job，
-- 網址與密鑰在 Vault，還沒設定時排程照常執行，只是不送出請求。

select cron.schedule(
  'remind-access-key-expiry',
  '0 1 * * *',
  $$select internal.call_notification_job('access-key-expiry')$$
);
