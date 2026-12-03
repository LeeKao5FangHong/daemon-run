-- 趨勢與個人紀錄的即時查詢（21-supabase-schema design.md「趨勢與個人紀錄用 Postgres function 即時查詢」）。
-- 只計入未隱藏、未刪除、已結束的紀錄（FR-EDIT-07、08）。週為週一至週日；日期一律用 local_date，
-- 已依紀錄時區切分（NFR-TRD-02、NFR-COM-10）。

-- ---------- 期間總量 ----------

-- p_period 為 week 或 month；回傳含 p_anchor_date 的期間與上一個同長度期間的總量
create function public.get_trend_summary(p_period text, p_anchor_date date)
returns jsonb
language plpgsql
stable
-- authenticated 不能執行 internal 的函式；只查 auth.uid() 的資料，所以用 security definer 代為呼叫
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_from date;
  v_to date;
  v_prev_from date;
  v_prev_to date;
begin
  if p_period = 'week' then
    v_from := date_trunc('week', p_anchor_date)::date;
    v_to := v_from + 6;
    v_prev_from := v_from - 7;
    v_prev_to := v_from - 1;
  elsif p_period = 'month' then
    v_from := date_trunc('month', p_anchor_date)::date;
    v_to := (v_from + interval '1 month')::date - 1;
    v_prev_from := (v_from - interval '1 month')::date;
    v_prev_to := v_from - 1;
  else
    raise exception 'period must be week or month' using errcode = '22023';
  end if;

  if v_user_id is null then
    return null;
  end if;

  return jsonb_build_object(
    'current', internal.period_totals(v_user_id, v_from, v_to),
    'previous', internal.period_totals(v_user_id, v_prev_from, v_prev_to)
  );
end;
$$;

-- 一段日期的總量；依每日彙總計算（NFR-TRD-01）。只由 get_trend_summary 呼叫
create function internal.period_totals(p_user_id uuid, p_from date, p_to date)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'from', p_from,
    'to', p_to,
    'kcal', coalesce(sum(d.kcal), 0),
    'movingSec', coalesce(sum(d.moving_sec), 0),
    'activityCount', coalesce(sum(d.activity_count), 0),
    'activeDays', count(*) filter (where d.activity_count > 0),
    'distanceMByType', coalesce(
      (
        select jsonb_object_agg(t.key, t.total)
        from (
          select e.key, sum(e.value::numeric) as total
          from public.daily_summaries x, jsonb_each_text(x.distance_m_by_type) e
          where x.user_id = p_user_id and x.local_date between p_from and p_to
          group by e.key
        ) t
      ),
      '{}'::jsonb
    )
  )
  from public.daily_summaries d
  where d.user_id = p_user_id and d.local_date between p_from and p_to;
$$;

-- ---------- 每週熱量 ----------

-- 回傳 p_from_date 到 p_to_date 涵蓋的每一週（週一開始）各類型熱量與合計；沒有紀錄的週也列出
create function public.get_weekly_kcal(p_from_date date, p_to_date date)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with weeks as (
    select generate_series(
      date_trunc('week', p_from_date),
      date_trunc('week', p_to_date),
      interval '1 week'
    )::date as week_start
  ),
  totals as (
    select date_trunc('week', a.local_date)::date as week_start, a.type, sum(a.kcal) as kcal
    from public.activities a
    where a.user_id = (select auth.uid())
      and a.local_date between date_trunc('week', p_from_date)::date and date_trunc('week', p_to_date)::date + 6
      and not a.hidden
      and a.deleted_at is null
      and a.status <> 'recording'
    group by 1, 2
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'weekStart', w.week_start,
        'kcalByType', coalesce(
          (select jsonb_object_agg(t.type, t.kcal) from totals t where t.week_start = w.week_start),
          '{}'::jsonb
        ),
        'totalKcal', coalesce((select sum(t.kcal) from totals t where t.week_start = w.week_start), 0)
      )
      order by w.week_start
    ),
    '[]'::jsonb
  )
  from weeks w;
$$;

-- ---------- 個人紀錄 ----------

-- 最長距離、最長時間、最大爬升、最快 5 公里（跑步）、目前與最長連續運動週數（FR-TRD-04、06）。
-- 最快 5 公里以距離至少 5 公里的跑步的平均配速換算（movingSec × 5000 ÷ distanceM），規格未定義算法，已回報。
-- 連續週數用目前的每週目標次數判斷每一週；規格沒有保存每週目標的歷史，已回報。
create function internal.personal_records(p_user_id uuid)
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
    select p.weekly_goal_count as goal,
      date_trunc('week', (now() at time zone p.timezone))::date as this_week
    from public.profiles p
    where p.id = p_user_id
  ),
  met_weeks as (
    select date_trunc('week', c.local_date)::date as week_start
    from counted c, profile p
    group by 1, p.goal
    having count(*) >= p.goal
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

revoke all on function internal.personal_records(uuid) from public, anon, authenticated;
grant execute on function internal.personal_records(uuid) to service_role;

-- 前端呼叫：只回傳登入者自己的個人紀錄。authenticated 讀不到 internal，所以用 security definer 代為呼叫
create function public.get_personal_records()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when (select auth.uid()) is null then null
    else internal.personal_records((select auth.uid())) end;
$$;

-- 新增紀錄的端點用來判斷破紀錄（FR-TRD-05）
create function public.get_personal_records_for(p_user_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select internal.personal_records(p_user_id);
$$;

revoke all on function public.get_trend_summary(text, date) from public, anon;
revoke all on function internal.period_totals(uuid, date, date) from public, anon, authenticated;
revoke all on function public.get_weekly_kcal(date, date) from public, anon;
revoke all on function public.get_personal_records() from public, anon;
revoke all on function public.get_personal_records_for(uuid) from public, anon, authenticated;
grant execute on function public.get_trend_summary(text, date) to authenticated, service_role;
grant execute on function public.get_weekly_kcal(date, date) to authenticated, service_role;
grant execute on function public.get_personal_records() to authenticated, service_role;
grant execute on function internal.period_totals(uuid, date, date) to service_role;
grant execute on function public.get_personal_records_for(uuid) to service_role;
