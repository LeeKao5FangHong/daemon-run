-- 每日、每週目標的生效規則（#168，168-weekly-goal-home design.md「生效日由 profiles 觸發器決定」）：
-- 第一次設定立即生效（每日：使用者時區的今天；每週：本週一），之後的修改從下一個週期生效
-- （明天；下週一），生效前再改以最後一次為準（FR-PROF-06..08）。
-- profiles 的目標欄位存「最後一次儲存的值」，生效值由變更紀錄算出。

-- ---------- 每週目標：預設改 1，既有資料重設（design.md「既有資料：每週目標一律改為 1」） ----------

drop trigger profiles_record_weekly_goal_on_insert on public.profiles;
drop trigger profiles_record_weekly_goal_on_update on public.profiles;

alter table public.profiles alter column weekly_goal_count set default 1;
update public.profiles set weekly_goal_count = 1 where weekly_goal_count <> 1;
delete from public.weekly_goal_changes;

comment on column public.profiles.weekly_goal_count is
  '最後一次儲存的每週目標天數 1–7，預設 1；生效值看 weekly_goal_changes（01-member/README.md）';

-- 沒有任何變更紀錄 → 本週一；已有 → 下週一
create or replace function internal.record_weekly_goal_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  this_monday date := public.weekly_goal_week_start(new.timezone, now());
  effective date;
begin
  if exists (select 1 from public.weekly_goal_changes w where w.user_id = new.id) then
    effective := this_monday + 7;
  else
    effective := this_monday;
  end if;
  insert into public.weekly_goal_changes as w (user_id, weekly_goal_count, effective_week_start)
  values (new.id, new.weekly_goal_count, effective)
  on conflict (user_id, effective_week_start) do update
    set weekly_goal_count = excluded.weekly_goal_count, created_at = now();
  return new;
end;
$$;

revoke all on function internal.record_weekly_goal_change() from public, anon, authenticated;

create trigger profiles_record_weekly_goal_on_update
  after update of weekly_goal_count on public.profiles
  for each row
  when (old.weekly_goal_count is distinct from new.weekly_goal_count)
  execute function internal.record_weekly_goal_change();

-- 前端角色可以改每週目標（RLS 限制在本人那一列）
grant update (weekly_goal_count) on public.profiles to authenticated;

-- ---------- 每日目標變更紀錄 ----------

create table public.daily_goal_changes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- null 表示取消目標
  daily_goal_minutes smallint
    check (daily_goal_minutes between 5 and 180 and daily_goal_minutes % 5 = 0),
  effective_from date not null,
  created_at timestamptz not null default now(),
  unique (user_id, effective_from)
);

comment on table public.daily_goal_changes is
  'DailyGoalChange：某一天的每日目標是 effective_from 不晚於該天的最後一筆；沒有任何一筆為未設定';

alter table public.daily_goal_changes enable row level security;

grant select on public.daily_goal_changes to authenticated;
create policy "daily_goal_changes: read own" on public.daily_goal_changes
  for select to authenticated using (user_id = (select auth.uid()));

-- 沒有任何變更紀錄 → 今天；已有 → 明天（使用者時區）
create function internal.record_daily_goal_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone new.timezone)::date;
  effective date;
begin
  if exists (select 1 from public.daily_goal_changes d where d.user_id = new.id) then
    effective := today + 1;
  else
    effective := today;
  end if;
  insert into public.daily_goal_changes as d (user_id, daily_goal_minutes, effective_from)
  values (new.id, new.daily_goal_minutes, effective)
  on conflict (user_id, effective_from) do update
    set daily_goal_minutes = excluded.daily_goal_minutes, created_at = now();
  return new;
end;
$$;

revoke all on function internal.record_daily_goal_change() from public, anon, authenticated;

create trigger profiles_record_daily_goal_on_update
  after update of daily_goal_minutes on public.profiles
  for each row
  when (old.daily_goal_minutes is distinct from new.daily_goal_minutes)
  execute function internal.record_daily_goal_change();

-- 已設定每日目標的帳號補一筆今天生效的紀錄
insert into public.daily_goal_changes (user_id, daily_goal_minutes, effective_from)
select p.id, p.daily_goal_minutes, (now() at time zone p.timezone)::date
from public.profiles p
where p.daily_goal_minutes is not null;
