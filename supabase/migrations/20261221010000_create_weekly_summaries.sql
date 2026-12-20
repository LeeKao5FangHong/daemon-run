-- 每週摘要（#40 第二部分；05-notification/notification.md「每週摘要」、FR-NOTI-06、07、NFR-NOTI-01、04）：
-- 每 15 分鐘由 pg_cron 經 pg_net 呼叫 api 函式，替使用者時區已過週一 07:00 的使用者產生上週摘要，
-- 再寄出到期的摘要信。下面的函式只給 api 函式（service role）呼叫。
create extension if not exists pg_net;

-- ---------- 資料表 ----------

-- 每位使用者每週一筆：同一週不會產生兩次，信寄出後記下時間
create table internal.weekly_summaries (
  user_id uuid not null references auth.users (id) on delete cascade,
  -- 摘要涵蓋的那一週的週一（使用者時區）
  week_start date not null check (extract(isodow from week_start) = 1),
  -- weekly_summary_stats 的結果；寄信時用它產生內容
  summary jsonb not null check (jsonb_typeof(summary) = 'object'),
  -- 要寄信時的寄送時間（勿擾時段延後後的時間）；不寄信為 null
  email_due_at timestamptz,
  emailed_at timestamptz,
  email_attempts smallint not null default 0,
  created_at timestamptz not null default now(),
  primary key (user_id, week_start)
);

comment on table internal.weekly_summaries is '已產生的每週摘要與摘要信的寄送狀態（FR-NOTI-06、07）';

create index weekly_summaries_email_due_idx on internal.weekly_summaries (email_due_at)
  where emailed_at is null and email_due_at is not null;

-- 用過的退訂連結（NFR-NOTI-04）：token 本身以 HMAC 簽章驗證，這裡只記 nonce，讓同一個連結只能用一次
create table internal.used_unsubscribe_tokens (
  nonce text primary key check (nonce ~ '^[A-Za-z0-9_-]{16,64}$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- token 的到期時間；過期後這筆紀錄就沒有用了，排程會清掉
  expires_at timestamptz not null,
  used_at timestamptz not null default now()
);

comment on table internal.used_unsubscribe_tokens is '已使用的退訂連結 nonce，讓連結只能用一次（NFR-NOTI-04）';

-- ---------- 摘要內容 ----------

-- 某位使用者某一週（週一到週日，使用者時區）的摘要：本週與前一週的總量、這週破的個人紀錄、
-- 到這週為止連續達成每週目標的週數。紀錄只算未隱藏、未刪除、已結束的（與趨勢相同）。
create function public.weekly_summary_stats(p_user_id uuid, p_week_start date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with counted as (
    select a.*
    from public.activities a
    where a.user_id = p_user_id
      and not a.hidden
      and a.deleted_at is null
      and a.status <> 'recording'
      -- 摘要只看到這週結束為止，之後的紀錄不影響
      and a.local_date <= p_week_start + 6
  ),
  totals as (
    select
      case when c.local_date >= p_week_start then 'week' else 'previous' end as period,
      count(*) as count,
      coalesce(sum(c.distance_m), 0) as distance_m,
      coalesce(sum(c.moving_sec), 0) as moving_sec,
      coalesce(sum(c.moving_sec) filter (where c.type = 'run' and c.distance_m > 0), 0) as run_moving_sec,
      coalesce(sum(c.distance_m) filter (where c.type = 'run' and c.distance_m > 0), 0) as run_distance_m
    from counted c
    where c.local_date >= p_week_start - 7
    group by 1
  ),
  -- 個人紀錄：到這週結束為止的最佳紀錄（同值取較早的一筆，與 internal.personal_records 相同）
  -- 落在這週，且之前已有可比較的紀錄才算破紀錄；第一筆不算（FR-TRD-05）
  bests as (
    (select 'longestDistance' as kind, c.id, c.type, c.local_date, c.started_at, c.distance_m::numeric as value
      from counted c where c.distance_m > 0
      order by c.distance_m desc, c.started_at limit 1)
    union all
    (select 'longestDuration', c.id, c.type, c.local_date, c.started_at, c.elapsed_sec::numeric
      from counted c order by c.elapsed_sec desc, c.started_at limit 1)
    union all
    (select 'largestAscent', c.id, c.type, c.local_date, c.started_at, c.ascent_m::numeric
      from counted c where c.ascent_m > 0
      order by c.ascent_m desc, c.started_at limit 1)
    union all
    (select 'fastest5kRun', c.id, c.type, c.local_date, c.started_at,
        round(c.moving_sec * 5000 / c.distance_m)
      from counted c where c.type = 'run' and c.distance_m >= 5000
      order by c.moving_sec / c.distance_m, c.started_at limit 1)
  ),
  records as (
    select b.*
    from bests b
    where b.local_date >= p_week_start
      and exists (
        select 1 from counted c
        where c.started_at < b.started_at
          and case b.kind
            when 'longestDistance' then c.distance_m > 0
            when 'largestAscent' then c.ascent_m > 0
            when 'fastest5kRun' then c.type = 'run' and c.distance_m >= 5000
            else true
          end
      )
  ),
  -- 連續達成每週目標：一週有運動的天數 ≥ 那一週的每週目標才算（FR-TRD-06、FR-PROF-07）。
  -- 每週用當時的目標；比第一筆變更更早的週用第一筆的目標，沒有變更紀錄時用目前的目標
  weeks as (
    select date_trunc('week', c.local_date)::date as week_start, count(distinct c.local_date) as days
    from counted c
    group by 1
  ),
  met as (
    select w.week_start
    from weeks w
    where w.days >= coalesce(
      (select g.weekly_goal_count from public.weekly_goal_changes g
        where g.user_id = p_user_id and g.effective_week_start <= w.week_start
        order by g.effective_week_start desc limit 1),
      (select g.weekly_goal_count from public.weekly_goal_changes g
        where g.user_id = p_user_id
        order by g.effective_week_start limit 1),
      (select p.weekly_goal_count from public.profiles p where p.id = p_user_id)
    )
  ),
  islands as (
    select m.week_start, m.week_start - (row_number() over (order by m.week_start))::integer * 7 as grp
    from met m
  ),
  streak as (
    select count(*) as weeks
    from islands i
    where i.grp = (select i2.grp from islands i2 where i2.week_start = p_week_start)
  )
  select jsonb_build_object(
    'weekStart', p_week_start,
    'week', (
      select jsonb_build_object(
        'count', coalesce(t.count, 0), 'distanceM', coalesce(t.distance_m, 0),
        'movingSec', coalesce(t.moving_sec, 0), 'runMovingSec', coalesce(t.run_moving_sec, 0),
        'runDistanceM', coalesce(t.run_distance_m, 0))
      from (select 1) x left join totals t on t.period = 'week'
    ),
    'previous', (
      select jsonb_build_object(
        'count', coalesce(t.count, 0), 'distanceM', coalesce(t.distance_m, 0),
        'movingSec', coalesce(t.moving_sec, 0), 'runMovingSec', coalesce(t.run_moving_sec, 0),
        'runDistanceM', coalesce(t.run_distance_m, 0))
      from (select 1) x left join totals t on t.period = 'previous'
    ),
    'records', coalesce(
      (select jsonb_agg(
          jsonb_build_object('kind', r.kind, 'value', r.value, 'localDate', r.local_date, 'activityType', r.type)
          order by array_position(array['longestDistance', 'longestDuration', 'largestAscent', 'fastest5kRun'], r.kind))
        from records r),
      '[]'::jsonb
    ),
    'streakWeeks', coalesce((select s.weeks from streak s), 0),
    'weeklyGoal', coalesce(
      (select g.weekly_goal_count from public.weekly_goal_changes g
        where g.user_id = p_user_id and g.effective_week_start <= p_week_start
        order by g.effective_week_start desc limit 1),
      (select p.weekly_goal_count from public.profiles p where p.id = p_user_id)
    )
  );
$$;

-- ---------- 產生與寄送 ----------

-- 這次要產生摘要的使用者：使用者時區已是週一 07:00 以後（週一當天），且還沒有上週的摘要。
-- 已驗證信箱、有個人資料、沒有申請刪除帳號的才算
create function public.weekly_summary_due_users(p_now timestamptz, p_limit integer)
returns table (user_id uuid, week_start date)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, (date_trunc('week', p_now at time zone p.timezone)::date - 7) as week_start
  from public.profiles p
  join auth.users u on u.id = p.id
  where u.email_confirmed_at is not null
    and p.deletion_requested_at is null
    and extract(isodow from p_now at time zone p.timezone) = 1
    and (p_now at time zone p.timezone)::time >= time '07:00'
    and not exists (
      select 1 from internal.weekly_summaries s
      where s.user_id = p.id
        and s.week_start = date_trunc('week', p_now at time zone p.timezone)::date - 7
    )
  order by p.id
  limit p_limit;
$$;

-- 記下這週的摘要；已經有了（同時執行的另一次排程先寫入）回傳 false
create function public.claim_weekly_summary(
  p_user_id uuid,
  p_week_start date,
  p_summary jsonb,
  p_email_due_at timestamptz
)
returns boolean
language sql
volatile
security definer
set search_path = ''
as $$
  with inserted as (
    insert into internal.weekly_summaries (user_id, week_start, summary, email_due_at)
    values (p_user_id, p_week_start, p_summary, p_email_due_at)
    on conflict do nothing
    returning 1
  )
  select exists (select 1 from inserted);
$$;

-- 到了寄送時間、還沒寄出的摘要信（失敗 3 次後不再重試）
create function public.weekly_summary_due_emails(p_now timestamptz, p_limit integer)
returns table (
  user_id uuid,
  week_start date,
  summary jsonb,
  email text,
  nickname text,
  timezone text
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.user_id, s.week_start, s.summary, u.email::text, p.nickname, p.timezone
  from internal.weekly_summaries s
  join auth.users u on u.id = s.user_id
  join public.profiles p on p.id = s.user_id
  where s.emailed_at is null
    and s.email_due_at <= p_now
    and s.email_attempts < 3
    and p.deletion_requested_at is null
    and u.email is not null
  order by s.email_due_at
  limit p_limit;
$$;

-- 記下寄信結果：成功記寄出時間，失敗累計次數
create function public.mark_weekly_summary_email(p_user_id uuid, p_week_start date, p_sent boolean)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update internal.weekly_summaries
  set emailed_at = case when p_sent then now() else emailed_at end,
    email_attempts = email_attempts + case when p_sent then 0 else 1 end
  where user_id = p_user_id and week_start = p_week_start;
$$;

-- ---------- 退訂 ----------

-- 用退訂連結關閉每週摘要的信箱管道（AC-NOTI-06）。token 的簽章與期限由 api 函式驗證；
-- 這裡記下 nonce，同一個連結第二次使用回傳 null。成功回傳使用者的信箱（結果頁遮蔽後顯示）。
-- App 內管道不變；沒有存過通知設定時，以預設值（含預設勿擾時段）建立一筆。
create function public.unsubscribe_weekly_summary_email(
  p_user_id uuid,
  p_nonce text,
  p_expires_at timestamptz
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_pref jsonb;
begin
  select u.email::text into v_email from auth.users u where u.id = p_user_id;
  if v_email is null then
    return null;
  end if;

  insert into internal.used_unsubscribe_tokens (nonce, user_id, expires_at)
  values (p_nonce, p_user_id, p_expires_at)
  on conflict do nothing;
  if not found then
    return null;
  end if;

  select coalesce(n.type_prefs -> 'weekly_summary', '{"enabled": true, "channels": ["in_app", "email"]}')
  into v_pref
  from public.notification_prefs n
  where n.user_id = p_user_id
  for update;
  v_pref := coalesce(v_pref, '{"enabled": true, "channels": ["in_app", "email"]}');
  v_pref := jsonb_set(
    v_pref,
    '{channels}',
    coalesce(
      (select jsonb_agg(c) from jsonb_array_elements(v_pref -> 'channels') c where c <> '"email"'),
      '[]'::jsonb
    )
  );

  insert into public.notification_prefs (user_id, type_prefs, quiet_start, quiet_end)
  values (p_user_id, jsonb_build_object('weekly_summary', v_pref), time '22:00', time '08:00')
  on conflict (user_id) do update
  set type_prefs = public.notification_prefs.type_prefs || jsonb_build_object('weekly_summary', v_pref);

  return v_email;
end;
$$;

revoke all on function public.weekly_summary_stats(uuid, date) from public, anon, authenticated;
revoke all on function public.weekly_summary_due_users(timestamptz, integer) from public, anon, authenticated;
revoke all on function public.claim_weekly_summary(uuid, date, jsonb, timestamptz) from public, anon, authenticated;
revoke all on function public.weekly_summary_due_emails(timestamptz, integer) from public, anon, authenticated;
revoke all on function public.mark_weekly_summary_email(uuid, date, boolean) from public, anon, authenticated;
revoke all on function public.unsubscribe_weekly_summary_email(uuid, text, timestamptz) from public, anon, authenticated;
grant execute on function public.weekly_summary_stats(uuid, date) to service_role;
grant execute on function public.weekly_summary_due_users(timestamptz, integer) to service_role;
grant execute on function public.claim_weekly_summary(uuid, date, jsonb, timestamptz) to service_role;
grant execute on function public.weekly_summary_due_emails(timestamptz, integer) to service_role;
grant execute on function public.mark_weekly_summary_email(uuid, date, boolean) to service_role;
grant execute on function public.unsubscribe_weekly_summary_email(uuid, text, timestamptz) to service_role;

-- ---------- 排程 ----------

-- 呼叫 api 函式的每週摘要端點。網址與密鑰放在 Vault（supabase/README.md「每週摘要排程」）：
-- weekly_summary_url、cron_secret；任一個沒設定時什麼都不做（本機與還沒設定的專案）
create function internal.request_weekly_summary()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select s.decrypted_secret into v_url from vault.decrypted_secrets s where s.name = 'weekly_summary_url';
  select s.decrypted_secret into v_secret from vault.decrypted_secrets s where s.name = 'cron_secret';
  if v_url is null or v_secret is null then
    return;
  end if;

  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );

  -- 過期的退訂連結紀錄已經沒有用
  delete from internal.used_unsubscribe_tokens where expires_at < now() - interval '1 day';
end;
$$;

revoke all on function internal.request_weekly_summary() from public, anon, authenticated;

-- 每 15 分鐘：週一 07:00 落在任何時區的整點或半點都能在 15 分鐘內產生（NFR-NOTI-01 一小時內寄完）
select cron.schedule('weekly-summary', '*/15 * * * *', $$select internal.request_weekly_summary()$$);
