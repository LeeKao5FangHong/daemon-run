-- #38：暫定徽章「連續達成一週」改成「連續達成7天」（06-badge/badge.md「取得規則」、AC-BADGE-13..15）。
-- 規則從 active_weeks 1 週改成 active_days 7 天，並依新規則重新判斷已有進度的使用者：
-- 不再符合的收回（granted_at 清回 null，寫一筆 revoke 發放紀錄），進度改成新規則的天數。
-- 不寫 revoked_at：save_badge_results 只在 granted_at 為 null 時發放、不會清掉 revoked_at，
-- 寫了之後再達成也會一直顯示未取得。

update public.badges
set
  name = '連續達成7天',
  description = '連續 7 天每天都有運動紀錄',
  rule = '{"metric": "active_days", "threshold": 7}',
  updated_at = now()
where id = 'b0000000-0000-4000-8000-000000000009';

with
  counted_days as (
    -- 同一天多筆只算 1 天；隱藏與已刪除的紀錄不計入
    select distinct a.user_id, a.local_date
    from public.activities a
    join public.user_badges ub
      on ub.user_id = a.user_id and ub.badge_id = 'b0000000-0000-4000-8000-000000000009'
    where not a.hidden and a.deleted_at is null
  ),
  runs as (
    -- 日期減掉序號相同的就是同一段連續
    select user_id, local_date,
      local_date - (row_number() over (partition by user_id order by local_date))::int as run_key
    from counted_days
  ),
  run_lengths as (
    select user_id, count(*)::int as days, max(local_date) as last_day
    from runs
    group by user_id, run_key
  ),
  today as (
    -- 「今天」用最近一筆紀錄的時區，與 _shared/badges.ts 相同
    select distinct on (a.user_id) a.user_id, (now() at time zone a.timezone)::date as today
    from public.activities a
    where not a.hidden and a.deleted_at is null
    order by a.user_id, a.started_at desc
  ),
  judged as (
    select ub.user_id,
      ub.granted_at is not null as was_granted,
      coalesce(max(r.days), 0) as longest,
      -- 今天還沒有紀錄不算中斷：最後一天是今天或昨天的那段才算目前連續
      coalesce(max(r.days) filter (where r.last_day >= t.today - 1), 0) as current
    from public.user_badges ub
    left join run_lengths r on r.user_id = ub.user_id
    left join today t on t.user_id = ub.user_id
    where ub.badge_id = 'b0000000-0000-4000-8000-000000000009'
    group by ub.user_id, ub.granted_at
  ),
  revoked as (
    insert into public.badge_grant_logs (user_id, badge_id, action, reason, activity_id)
    select user_id, 'b0000000-0000-4000-8000-000000000009', 'revoke', 'rule_changed', null
    from judged
    where was_granted and longest < 7
    returning user_id
  )
update public.user_badges ub
set
  granted_at = case when j.longest >= 7 then ub.granted_at end,
  progress = case when ub.granted_at is not null and j.longest >= 7 then j.longest else j.current end
from judged j
where ub.user_id = j.user_id and ub.badge_id = 'b0000000-0000-4000-8000-000000000009';
