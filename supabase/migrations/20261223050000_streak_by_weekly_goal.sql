-- 持續運動週數依當週的每週目標與有紀錄的天數（#168，FR-TRD-04、06，AC-TRD-06、07、10、12）：
-- 一週有紀錄的不同 local_date 天數 ≥ 該週生效的每週目標（weekly_goal_changes，沒有為 1）才計一週；
-- 本週未達成不算中斷。徽章的 weekStreaks（supabase/functions/_shared/badges.ts）用同一規則。
-- 其他個人紀錄與原本相同（20261203110000_create_trend_functions.sql）。

create or replace function internal.personal_records(p_user_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with counted as (
    select a.*
    from public.activities a
    where a.user_id = p_user_id
      and not a.hidden
      and a.deleted_at is null
      and a.status <> 'recording'
  ),
  profile as (
    select date_trunc('week', (now() at time zone p.timezone))::date as this_week
    from public.profiles p
    where p.id = p_user_id
  ),
  -- 每週有紀錄的天數（同一天多筆只算一天）
  week_days as (
    select date_trunc('week', c.local_date)::date as week_start,
      count(distinct c.local_date) as days
    from counted c
    group by 1
  ),
  -- 該週生效的目標：生效週不晚於該週週一的最後一筆變更紀錄，沒有就是預設 1
  met_weeks as (
    select w.week_start
    from week_days w
    where w.days >= coalesce(
      (
        select g.weekly_goal_count
        from public.weekly_goal_changes g
        where g.user_id = p_user_id and g.effective_week_start <= w.week_start
        order by g.effective_week_start desc
        limit 1
      ),
      1
    )
  ),
  islands as (
    select m.week_start, m.week_start - (row_number() over (order by m.week_start))::integer * 7 as grp
    from met_weeks m
  ),
  runs as (
    select count(*) as weeks, max(i.week_start) as last_week
    from islands i
    group by i.grp
  )
  select jsonb_build_object(
    'longestDistance', (
      select jsonb_build_object('activityId', c.id, 'value', c.distance_m)
      from counted c where c.distance_m is not null and c.distance_m > 0
      order by c.distance_m desc, c.started_at limit 1
    ),
    'longestDuration', (
      select jsonb_build_object('activityId', c.id, 'value', c.elapsed_sec)
      from counted c order by c.elapsed_sec desc, c.started_at limit 1
    ),
    'largestAscent', (
      select jsonb_build_object('activityId', c.id, 'value', c.ascent_m)
      from counted c where c.ascent_m is not null and c.ascent_m > 0
      order by c.ascent_m desc, c.started_at limit 1
    ),
    'fastest5kRun', (
      select jsonb_build_object(
        'activityId', c.id,
        'value', round(c.moving_sec * 5000 / c.distance_m)
      )
      from counted c
      where c.type = 'run' and c.distance_m >= 5000
      order by c.moving_sec / c.distance_m, c.started_at limit 1
    ),
    'currentStreakWeeks', coalesce(
      (
        select r.weeks from runs r, profile p
        -- 本週尚未結束不算中斷：連續區段的最後一週是本週或上週才算目前連續
        where r.last_week in (p.this_week, p.this_week - 7)
      ),
      0
    ),
    'longestStreakWeeks', coalesce((select max(r.weeks) from runs r), 0)
  );
$$;
