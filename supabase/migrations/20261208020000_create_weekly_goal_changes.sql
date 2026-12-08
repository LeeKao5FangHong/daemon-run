-- 每週目標變更紀錄（FR-PROF-06、FR-TRD-06、AC-PROF-05；#54 決定）：
-- 連續運動週數以每一週當時的目標判斷，所以每次設定目標都記一筆，生效週為當時所在週的週一（使用者時區）。
-- 由 profiles 的 trigger 寫入，任何寫入 profiles 的路徑都會留下紀錄，且與 profiles 在同一交易
-- （64-align-member-api design.md「每週目標變更紀錄用資料表加 trigger 寫入」）。

create table public.weekly_goal_changes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  weekly_goal_count smallint not null check (weekly_goal_count between 1 and 7),
  effective_week_start date not null check (extract(isodow from effective_week_start) = 1),
  created_at timestamptz not null default now(),
  -- 同一週改多次只留最後一次
  unique (user_id, effective_week_start)
);

comment on table public.weekly_goal_changes is 'WeeklyGoalChange：某一週適用的目標是 effective_week_start 不晚於該週週一的最後一筆';

alter table public.weekly_goal_changes enable row level security;

grant select on public.weekly_goal_changes to authenticated;
create policy "weekly_goal_changes: read own" on public.weekly_goal_changes
  for select to authenticated using (user_id = (select auth.uid()));

-- 某個時間點在使用者時區所在週的週一（週一到週日為一週，與 FR-TRD-06 相同）
create function public.weekly_goal_week_start(p_timezone text, p_at timestamptz)
returns date
language sql
stable
set search_path = ''
as $$
  select date_trunc('week', p_at at time zone p_timezone)::date;
$$;

revoke all on function public.weekly_goal_week_start(text, timestamptz) from public, anon, authenticated;
grant execute on function public.weekly_goal_week_start(text, timestamptz) to service_role;

create function internal.record_weekly_goal_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.weekly_goal_changes as w (user_id, weekly_goal_count, effective_week_start)
  values (
    new.id,
    new.weekly_goal_count,
    public.weekly_goal_week_start(new.timezone, now())
  )
  on conflict (user_id, effective_week_start) do update
    set weekly_goal_count = excluded.weekly_goal_count, created_at = now();
  return new;
end;
$$;

revoke all on function internal.record_weekly_goal_change() from public, anon, authenticated;

create trigger profiles_record_weekly_goal_on_insert
  after insert on public.profiles
  for each row execute function internal.record_weekly_goal_change();

create trigger profiles_record_weekly_goal_on_update
  after update of weekly_goal_count on public.profiles
  for each row
  when (old.weekly_goal_count is distinct from new.weekly_goal_count)
  execute function internal.record_weekly_goal_change();

-- 既有的 profiles 補第一筆：從建立當週起生效
insert into public.weekly_goal_changes (user_id, weekly_goal_count, effective_week_start)
select p.id, p.weekly_goal_count, public.weekly_goal_week_start(p.timezone, p.created_at)
from public.profiles p
on conflict (user_id, effective_week_start) do nothing;
