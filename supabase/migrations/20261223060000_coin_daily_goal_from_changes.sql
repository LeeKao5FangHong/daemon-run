-- 目標獎勵改用當天生效中的每日目標（FR-COIN-23、AC-COIN-39；142-character-backend tasks.md 5.3）。
-- profiles.daily_goal_minutes 在 #168 之後是「最後一次儲存的值」，修改要明天才生效，
-- 所以某一天的目標改讀 daily_goal_changes：effective_from 不晚於那天的最後一筆，沒有任何一筆為未設定（null）。
-- 只改函式內容，create or replace 保留原本的權限設定。
create or replace function internal.coin_daily_goal(p_user_id uuid, p_local_date date)
returns smallint
language sql
stable
set search_path = ''
as $$
  select d.daily_goal_minutes
  from public.daily_goal_changes d
  where d.user_id = p_user_id and d.effective_from <= p_local_date
  order by d.effective_from desc
  limit 1;
$$;
