-- 寫入大軌跡的查詢時限（21-supabase-schema design.md「GPX 匯入不用 XML 套件，實測上傳大小與時間」）。
-- service_role 沒有自己的設定時，經由 API 呼叫沿用 authenticator 的 8 秒；約 10 萬點以上的 GPX
-- 在 save_activity_results 寫入軌跡時會逾時（實測 168,000 點逾時）。service_role 只給 Edge Function 使用，
-- 前端的 anon（3 秒）與 authenticated（8 秒）不變。
alter role service_role set statement_timeout = '60s';

-- 讓 PostgREST 重新讀取角色設定
notify pgrst, 'reload config';
