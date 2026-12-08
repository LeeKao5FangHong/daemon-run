-- 運動紀錄、軌跡與編修紀錄
-- Activity、TrackPoint：02-activity/README.md；ActivityEdit：04-record-edit/record-edit.md
-- Activity.effort 不放這裡，放在 internal schema（努力值 migration）。

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type in ('walk', 'run', 'ride')),
  -- MVP 只用 gpx、manual；其他值保留給後續的紀錄方式
  source text not null check (source in ('web_gps', 'gpx', 'fit', 'healthkit', 'manual')),
  status text not null default 'computed' check (status in ('recording', 'ended', 'computed')),
  -- 手動輸入與匯入沒有結束原因，可為 null
  end_reason text check (end_reason in ('manual', 'idle_auto')),
  started_at timestamptz not null,
  -- 記錄中（recording）還沒有結束時間
  ended_at timestamptz,
  raw_started_at timestamptz not null,
  raw_ended_at timestamptz,
  timezone text not null check (public.is_valid_timezone(timezone)),
  -- 依開始時間的當地日期，決定月曆與每日彙總歸屬（NFR-COM-10）
  local_date date not null,
  elapsed_sec integer not null check (elapsed_sec >= 0),
  moving_sec integer not null check (moving_sec >= 0),
  -- 手動輸入的距離、爬升為選填（FR-REC-01）；沒填時為 null，不當成 0
  distance_m numeric(10, 1) check (distance_m >= 0),
  ascent_m numeric(8, 1) check (ascent_m >= 0),
  descent_m numeric(8, 1) check (descent_m >= 0),
  avg_speed_mps numeric(6, 3) check (avg_speed_mps >= 0),
  max_speed_mps numeric(6, 3) check (max_speed_mps >= 0),
  -- 快取最新快照的熱量；計算前為 0
  kcal numeric(8, 1) not null default 0 check (kcal >= 0),
  has_track boolean not null,
  -- 指向最新的 EffortSnapshot；外鍵在快照表建立後加上
  current_snapshot_id uuid,
  note text,
  hidden boolean not null default false,
  edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  -- 併發控制（NFR-EDIT-02）：每次寫入加 1，請求帶的版本不同時回傳 conflict
  version integer not null default 1 check (version >= 1),

  -- 子表用 (id, user_id) 參照，確保子表的 user_id 與紀錄擁有者一致
  unique (id, user_id),
  check (ended_at is null or ended_at > started_at),
  check (status = 'recording' or ended_at is not null),
  -- FR-REC-04：未滿 10 分鐘的紀錄不保留（記錄中除外）
  check (status = 'recording' or elapsed_sec >= 600),
  check (moving_sec <= elapsed_sec),
  check (source <> 'manual' or has_track = false)
);

comment on column public.activities.version is '併發控制用，規格資料模型沒有這個欄位（NFR-EDIT-02），已回報';

create index activities_user_local_date_idx on public.activities (user_id, local_date);
create index activities_user_started_at_idx on public.activities (user_id, started_at);
create index activities_user_deleted_at_idx on public.activities (user_id, deleted_at) where deleted_at is not null;

alter table public.activities enable row level security;

-- 整條軌跡存成一份欄式 JSON：{ t: [], lat: [], lon: [], altM: [], hAccM: [], vAccM: [], speedMps: [] }
create table public.activity_tracks (
  activity_id uuid primary key,
  user_id uuid not null,
  points jsonb not null check (jsonb_typeof(points) = 'object'),
  foreign key (activity_id, user_id) references public.activities (id, user_id) on delete cascade
);

alter table public.activity_tracks enable row level security;

create table public.activity_edits (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null,
  user_id uuid not null,
  edited_at timestamptz not null default now(),
  -- Array<{ field, before, after }>
  changes jsonb not null check (jsonb_typeof(changes) = 'array'),
  -- 有重算時指向新快照；外鍵在快照表建立後加上
  snapshot_id uuid,
  foreign key (activity_id, user_id) references public.activities (id, user_id) on delete cascade
);

create index activity_edits_activity_idx on public.activity_edits (activity_id, edited_at);

alter table public.activity_edits enable row level security;
