-- 通知與徽章
-- Notification、NotificationPref：05-notification/notification.md
-- Badge、UserBadge、BadgeGrantLog：06-badge/badge.md

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type in (
    'idle_check', 'auto_ended', 'workout_reminder', 'weekly_goal', 'weekly_summary',
    'personal_record', 'ramp_up', 'badge_earned', 'account_security'
  )),
  -- 實際發送的管道
  channels text[] not null check (channels <@ array['in_app', 'email']::text[] and cardinality(channels) > 0),
  title text not null,
  body text not null,
  link text,
  -- 勿擾時段延後時 scheduled_at 比建立時間晚
  scheduled_at timestamptz,
  sent_at timestamptz,
  read_at timestamptz,
  -- 90 天後清除（排程屬於通知 issue）
  created_at timestamptz not null default now()
);

create index notifications_user_created_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

create table public.notification_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- 每種 type 的 { enabled, channels }；沒有列出的類型使用 notification.md「通知類型」表的預設值
  type_prefs jsonb not null default '{}' check (jsonb_typeof(type_prefs) = 'object'),
  -- 勿擾時段；兩者皆為 null 表示沒有設定
  quiet_start time,
  quiet_end time,
  -- Array<{ weekday, time }>
  workout_reminders jsonb not null default '[]' check (jsonb_typeof(workout_reminders) = 'array'),
  check ((quiet_start is null) = (quiet_end is null))
);

alter table public.notification_prefs enable row level security;

create table public.badges (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null,
  icon_url text not null,
  category text not null check (category in ('count', 'streak', 'limited')),
  -- { metric, threshold, activityType? }
  rule jsonb not null check (jsonb_typeof(rule) = 'object'),
  -- 期間限定用
  starts_at timestamptz,
  ends_at timestamptz,
  status text not null default 'draft' check (status in ('draft', 'active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

alter table public.badges enable row level security;

create table public.user_badges (
  user_id uuid not null references auth.users (id) on delete cascade,
  badge_id uuid not null references public.badges (id) on delete cascade,
  -- 目前進度，給說明卡顯示
  progress numeric(10, 1) not null default 0 check (progress >= 0),
  granted_at timestamptz,
  revoked_at timestamptz,
  primary key (user_id, badge_id)
);

alter table public.user_badges enable row level security;

create table public.badge_grant_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  badge_id uuid not null references public.badges (id) on delete cascade,
  action text not null check (action in ('grant', 'revoke')),
  reason text not null,
  -- 觸發的紀錄；紀錄永久刪除後保留發放紀錄
  activity_id uuid references public.activities (id) on delete set null,
  at timestamptz not null default now()
);

create index badge_grant_logs_user_idx on public.badge_grant_logs (user_id, at);

alter table public.badge_grant_logs enable row level security;
