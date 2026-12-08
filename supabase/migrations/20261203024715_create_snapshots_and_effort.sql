-- 計算快照、區段、每日彙總，以及只有後台讀得到的努力值（FR-EFF-05）
-- EffortSnapshot、Segment：02-activity/README.md；DailySummary：03-record-view/README.md；ParamSet：shared/data-conventions.md
--
-- 努力值與 ParamSet 放在 internal schema。internal 不在 config.toml 的 [api].schemas，
-- 也不授權給 anon、authenticated，所以前端金鑰透過 API 讀不到。Edge Function 透過只限
-- service_role 的 Postgres function 讀寫（get_compute_context、save_activity_results）。

create schema internal;

revoke all on schema internal from public, anon, authenticated;
grant usage on schema internal to service_role;
alter default privileges in schema internal revoke all on tables from public, anon, authenticated;
alter default privileges in schema internal revoke all on functions from public, anon, authenticated;
alter default privileges in schema internal grant all on tables to service_role;

-- 參數版本：收錄各模組「參數」段的全部數值，包含強度係數表，所以只放後台
create table internal.param_sets (
  version text primary key,
  created_at timestamptz not null default now(),
  params jsonb not null check (jsonb_typeof(params) = 'object')
);

-- ---------- public：前端可讀的部分 ----------

create table public.effort_snapshots (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null,
  user_id uuid not null,
  params_version text not null references internal.param_sets (version),
  reason text not null check (reason in ('initial', 'edit', 'recompute')),
  computed_at timestamptz not null default now(),
  weight_kg_used numeric(5, 1) not null check (weight_kg_used between 20 and 300),
  kcal numeric(8, 1) not null check (kcal >= 0),
  -- MET → 分鐘數，給熱量明細
  kcal_by_met jsonb not null default '{}' check (jsonb_typeof(kcal_by_met) = 'object'),
  -- 強度係數 → 分鐘數，給強度分布圖（規格列為前台資料）
  intensity_minutes jsonb not null default '{}' check (jsonb_typeof(intensity_minutes) = 'object'),
  unique (id, user_id),
  foreign key (activity_id, user_id) references public.activities (id, user_id) on delete cascade
);

create index effort_snapshots_activity_idx on public.effort_snapshots (activity_id, computed_at);

alter table public.effort_snapshots enable row level security;

alter table public.activities
  add constraint activities_current_snapshot_fk
  foreign key (current_snapshot_id) references public.effort_snapshots (id) on delete set null;

alter table public.activity_edits
  add constraint activity_edits_snapshot_fk
  foreign key (snapshot_id) references public.effort_snapshots (id) on delete set null;

create table public.segments (
  snapshot_id uuid not null,
  idx integer not null check (idx >= 0),
  user_id uuid not null,
  start_t timestamptz not null,
  end_t timestamptz not null,
  duration_sec integer not null check (duration_sec >= 0),
  distance_m numeric(10, 1) not null check (distance_m >= 0),
  ascent_m numeric(8, 1) not null check (ascent_m >= 0),
  avg_speed_mps numeric(6, 3) not null check (avg_speed_mps >= 0),
  -- 非 counted 在詳情頁顯示為灰色並附原因
  status text not null check (status in ('counted', 'idle', 'over_speed')),
  primary key (snapshot_id, idx),
  check (end_t >= start_t),
  foreign key (snapshot_id, user_id) references public.effort_snapshots (id, user_id) on delete cascade
);

alter table public.segments enable row level security;

-- 不含隱藏與已刪除的紀錄；可由紀錄重算
create table public.daily_summaries (
  user_id uuid not null references auth.users (id) on delete cascade,
  local_date date not null,
  kcal numeric(9, 1) not null default 0 check (kcal >= 0),
  activity_count integer not null default 0 check (activity_count >= 0),
  moving_sec integer not null default 0 check (moving_sec >= 0),
  -- { walk, run, ride } → 公尺
  distance_m_by_type jsonb not null default '{}' check (jsonb_typeof(distance_m_by_type) = 'object'),
  primary key (user_id, local_date)
);

alter table public.daily_summaries enable row level security;

-- ---------- internal：只有後台讀寫的努力值 ----------

-- Activity.effort：快取最新快照的努力值
create table internal.activity_efforts (
  activity_id uuid primary key,
  user_id uuid not null,
  effort numeric(8, 2) not null check (effort >= 0),
  foreign key (activity_id, user_id) references public.activities (id, user_id) on delete cascade
);

-- EffortSnapshot 的努力值欄位
create table internal.snapshot_efforts (
  snapshot_id uuid primary key,
  user_id uuid not null,
  effort_from_segments numeric(8, 2) not null check (effort_from_segments >= 0),
  ascent_bonus numeric(8, 2) not null check (ascent_bonus >= 0),
  effort_raw numeric(8, 2) not null check (effort_raw >= 0),
  -- 當日在這筆之前已累計，用來重現軟上限
  daily_effort_before numeric(8, 2) not null check (daily_effort_before >= 0),
  effort_final numeric(8, 2) not null check (effort_final >= 0),
  foreign key (snapshot_id, user_id) references public.effort_snapshots (id, user_id) on delete cascade
);

-- Segment 的強度係數與努力值
create table internal.segment_efforts (
  snapshot_id uuid not null,
  idx integer not null,
  coef numeric(5, 2) not null check (coef >= 0),
  effort numeric(8, 2) not null check (effort >= 0),
  primary key (snapshot_id, idx),
  foreign key (snapshot_id, idx) references public.segments (snapshot_id, idx) on delete cascade
);

-- DailySummary 的努力值欄位
create table internal.daily_effort_summaries (
  user_id uuid not null,
  local_date date not null,
  effort_raw numeric(9, 2) not null default 0 check (effort_raw >= 0),
  effort_counted numeric(9, 2) not null default 0 check (effort_counted >= 0),
  primary key (user_id, local_date),
  foreign key (user_id, local_date) references public.daily_summaries (user_id, local_date) on delete cascade
);

-- 防禦：即使日後有人誤把 internal 加進 API，沒有政策也讀不到任何列（service_role 不受 RLS 限制）
alter table internal.param_sets enable row level security;
alter table internal.activity_efforts enable row level security;
alter table internal.snapshot_efforts enable row level security;
alter table internal.segment_efforts enable row level security;
alter table internal.daily_effort_summaries enable row level security;

grant all on all tables in schema internal to service_role;
