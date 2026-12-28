-- 紀錄總覽選單一運動類型時，持續運動週數也依該類型計算（暫定：規格沒有分類型的持續週數）。
-- 規則同 20261223050000：一週有該類型紀錄的不同 local_date 天數 ≥ 該週生效的每週目標才計一週；本週未達成不算中斷。
-- 新增 internal.streak_weeks(使用者, 類型)，p_type 為 null 代表全部類型；
-- 新增 internal.records_of_type(使用者, 類型)：只算某一種運動的最長距離、最長時間、最大爬升（跑步另有最快 5 公里）；
-- internal.personal_records 多回傳 currentStreakWeeksByType、longestStreakWeeksByType、recordsByType（其餘欄位不變）。

create or replace function internal.streak_weeks(p_user_id uuid, p_type text)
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
      and (p_type is null or a.type = p_type)
  ),
  profile as (
    select date_trunc('week', (now() at time zone p.timezone))::date as this_week
    from public.profiles p
    where p.id = p_user_id
  ),
  week_days as (
    select date_trunc('week', c.local_date)::date as week_start,
      count(distinct c.local_date) as days
    from counted c
    group by 1
  ),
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
    'current', coalesce(
      (
        select r.weeks from runs r, profile p
        where r.last_week in (p.this_week, p.this_week - 7)
      ),
      0
    ),
    'longest', coalesce((select max(r.weeks) from runs r), 0)
  );
$$;

revoke all on function internal.streak_weeks(uuid, text) from public, anon, authenticated;
grant execute on function internal.streak_weeks(uuid, text) to service_role;

create or replace function internal.records_of_type(p_user_id uuid, p_type text)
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
      and a.type = p_type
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
      where p_type = 'run' and c.distance_m >= 5000
      order by c.moving_sec / c.distance_m, c.started_at limit 1
    )
  );
$$;

revoke all on function internal.records_of_type(uuid, text) from public, anon, authenticated;
grant execute on function internal.records_of_type(uuid, text) to service_role;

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
    'currentStreakWeeks', (internal.streak_weeks(p_user_id, null)->>'current')::integer,
    'longestStreakWeeks', (internal.streak_weeks(p_user_id, null)->>'longest')::integer,
    'currentStreakWeeksByType', (
      select jsonb_object_agg(t.type, (internal.streak_weeks(p_user_id, t.type)->>'current')::integer)
      from (values ('walk'), ('run'), ('ride')) as t(type)
    ),
    'recordsByType', (
      select jsonb_object_agg(t.type, internal.records_of_type(p_user_id, t.type))
      from (values ('walk'), ('run'), ('ride')) as t(type)
    ),
    'longestStreakWeeksByType', (
      select jsonb_object_agg(t.type, (internal.streak_weeks(p_user_id, t.type)->>'longest')::integer)
      from (values ('walk'), ('run'), ('ride')) as t(type)
    )
  );
$$;
