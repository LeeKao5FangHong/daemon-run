-- 會員個人資料（01-member/README.md 的 User 表，不含 Supabase Auth 管理的欄位）
-- email、emailVerifiedAt、passwordHash 在 auth.users；UserSession 由 Supabase Auth 的 session 管理。

-- 檢查時區是否為 Postgres 認得的 IANA 名稱（NFR-COM-10）。
-- check 約束以寫入者的權限執行函式，所以 authenticated 必須能執行；
-- 這支函式只回傳布林值、不讀任何資料，被當成 API 呼叫也無妨。未登入的 anon 不需要。
create function public.is_valid_timezone(tz text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
begin
  perform now() at time zone tz;
  return true;
exception
  when invalid_parameter_value then
    return false;
end;
$$;

revoke execute on function public.is_valid_timezone(text) from public, anon;
grant execute on function public.is_valid_timezone(text) to authenticated, service_role;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null check (btrim(nickname) <> ''),
  avatar_url text,
  -- FR-AUTH-05、AC-PROF-04：體重 20–300 kg
  weight_kg numeric(5, 1) not null check (weight_kg between 20 and 300),
  birth_year smallint,
  timezone text not null check (public.is_valid_timezone(timezone)),
  unit_system text not null default 'metric' check (unit_system in ('metric', 'imperial')),
  -- 規格沒有寫預設值；註冊流程不填這一欄，暫以 walk 為預設，已回報待確認
  default_activity_type text not null default 'walk' check (default_activity_type in ('walk', 'run', 'ride')),
  -- FR-PROF-07：每週目標 1–7 次，預設 3
  weekly_goal_count smallint not null default 3 check (weekly_goal_count between 1 and 7),
  created_at timestamptz not null default now(),
  deletion_requested_at timestamptz
);

comment on table public.profiles is 'User 的個人資料與偏好；一列對應 auth.users 的一個使用者';

-- 建表時就開啟 RLS，未加政策前前端角色讀寫不到任何列；政策在 RLS migration 加上。
alter table public.profiles enable row level security;
