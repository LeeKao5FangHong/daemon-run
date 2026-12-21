-- 每週摘要的對象與數字（notification.md「每週摘要」；40-notify-email-weekly-summary design.md「每週摘要」）。
-- 每小時整點由 POST /internal/jobs/weekly-summaries 呼叫：回傳在 p_now 這個小時、使用者時區為週一 08 點、
-- 上週（週一到週日）有紀錄的使用者。次數、熱量、運動時間沿用 internal.period_totals，
-- 新個人紀錄與持續運動週數沿用 internal.personal_records（FR-TRD-06），不重寫算法。
-- wants_email：開啟每週摘要的信箱管道且信箱已驗證；沒存過設定時預設只有 App 內。
-- 依最近登入時間由新到舊排序，每週摘要信超過每日上限時先寄給最近登入的人。

create function public.weekly_summary_candidates(p_now timestamptz default now())
returns table (
  user_id uuid,
  week_start date,
  week_end date,
  activity_count integer,
  kcal numeric,
  moving_sec integer,
  new_records jsonb,
  streak_weeks integer,
  wants_email boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with due as (
    select p.id as uid,
      u.email_confirmed_at,
      u.last_sign_in_at,
      (p_now at time zone p.timezone)::date - 7 as from_date
    from public.profiles p
    join auth.users u on u.id = p.id
    where extract(isodow from p_now at time zone p.timezone) = 1
      and extract(hour from p_now at time zone p.timezone) = 8
  ),
  computed as (
    select d.*,
      internal.period_totals(d.uid, d.from_date, d.from_date + 6) as totals,
      internal.personal_records(d.uid) as records
    from due d
  )
  select c.uid,
    c.from_date,
    c.from_date + 6,
    (c.totals ->> 'activityCount')::integer,
    (c.totals ->> 'kcal')::numeric,
    (c.totals ->> 'movingSec')::integer,
    coalesce(
      (
        select jsonb_agg(k.name order by k.ord)
        from (
          values ('longestDistance', 1), ('longestDuration', 2), ('largestAscent', 3), ('fastest5kRun', 4)
        ) as k(name, ord)
        join public.activities a on a.id = (c.records -> k.name ->> 'activityId')::uuid
        where a.local_date between c.from_date and c.from_date + 6
      ),
      '[]'::jsonb
    ),
    coalesce((c.records ->> 'currentStreakWeeks')::integer, 0),
    c.email_confirmed_at is not null
      and coalesce((np.type_prefs -> 'weekly_summary' ->> 'enabled')::boolean, false)
      and coalesce(np.type_prefs -> 'weekly_summary' -> 'channels' ? 'email', false)
  from computed c
  left join public.notification_prefs np on np.user_id = c.uid
  where (c.totals ->> 'activityCount')::integer > 0
  order by c.last_sign_in_at desc nulls last;
$$;

revoke all on function public.weekly_summary_candidates(timestamptz) from public, anon, authenticated;
grant execute on function public.weekly_summary_candidates(timestamptz) to service_role;
