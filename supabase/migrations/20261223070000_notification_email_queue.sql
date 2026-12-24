-- 通知信的寄件佇列與每週摘要信的退訂（40-notify-email-weekly-summary design.md
-- 「以 notifications 當寄件佇列」「退訂」；FR-NOTI-06、NFR-NOTI-01、NFR-NOTI-04）。
-- 只新增欄位、資料表與函式，既有程式不受影響。

alter table public.notifications
  -- 寄信排程認領的時間；超過 15 分鐘仍未寄出的可被重新認領
  add column dispatching_at timestamptz,
  -- 同一使用者同一個 key 只能有一則，例如 weekly_summary:2026-12-14
  add column dedupe_key text,
  -- 產生信件需要的資料，例如每週摘要的數字
  add column payload jsonb not null default '{}' check (jsonb_typeof(payload) = 'object'),
  -- 組不出信件（沒有樣板或資料不完整）而放棄寄送的時間；不再認領，免得一直佔住佇列
  add column email_skipped_at timestamptz;

create unique index notifications_user_dedupe_idx
  on public.notifications (user_id, dedupe_key)
  where dedupe_key is not null;

-- 待寄的每週摘要信：寄信排程每 5 分鐘查一次。帳號安全信由 api 函式當下直接寄出（#185），不經過佇列
create index notifications_pending_email_idx
  on public.notifications (coalesce(scheduled_at, created_at))
  where type = 'weekly_summary' and sent_at is null and email_skipped_at is null
    and 'email' = any(channels);

-- ---------- 認領待寄的信 ----------

-- 回傳這次要寄的信並標記 dispatching_at；兩個排程同時執行時不會拿到同一則（skip locked）。
-- 只認領每週摘要（帳號安全信由 api 函式當下寄出），且信箱已驗證、已到排定時間、還沒寄出也沒放棄的通知（FR-NOTI-06）。
create function public.claim_pending_emails(p_limit integer default 50)
returns table (
  id uuid,
  user_id uuid,
  type text,
  title text,
  body text,
  link text,
  payload jsonb,
  email text,
  nickname text,
  timezone text
)
language sql
volatile
security definer
set search_path = ''
as $$
  with picked as (
    select n.id
    from public.notifications n
    join auth.users u on u.id = n.user_id
    where 'email' = any(n.channels)
      and n.type = 'weekly_summary'
      and n.sent_at is null
      and n.email_skipped_at is null
      and coalesce(n.scheduled_at, n.created_at) <= now()
      and (n.dispatching_at is null or n.dispatching_at < now() - interval '15 minutes')
      and u.email_confirmed_at is not null
    order by coalesce(n.scheduled_at, n.created_at)
    limit p_limit
    for update of n skip locked
  ),
  claimed as (
    update public.notifications n
    set dispatching_at = now()
    from picked
    where n.id = picked.id
    returning n.id, n.user_id, n.type, n.title, n.body, n.link, n.payload
  )
  select c.id, c.user_id, c.type, c.title, c.body, c.link, c.payload,
    u.email::text, p.nickname, coalesce(p.timezone, 'UTC')
  from claimed c
  join auth.users u on u.id = c.user_id
  left join public.profiles p on p.id = c.user_id;
$$;

revoke all on function public.claim_pending_emails(integer) from public, anon, authenticated;
grant execute on function public.claim_pending_emails(integer) to service_role;

-- ---------- 退訂 ----------

-- 每封每週摘要信一個 token，只存 SHA-256 雜湊（NFR-NOTI-04）。只有 service role 讀寫。
create table public.email_unsubscribe_tokens (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  notification_id uuid references public.notifications (id) on delete set null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

comment on table public.email_unsubscribe_tokens is '每週摘要信的一次性退訂連結；寄出後 30 天有效';

alter table public.email_unsubscribe_tokens enable row level security;
revoke all on public.email_unsubscribe_tokens from public, anon, authenticated;

-- 用 token 關閉每週摘要的信箱管道（AC-NOTI-06）。App 內管道不變；沒有設定列時以預設值建立
-- （勿擾 22:00–08:00）。有效時回傳信箱，未知、已用或過期時回傳 null 且不改任何設定。
create function public.unsubscribe_weekly_summary(p_token_hash text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_current jsonb;
  v_channels jsonb;
  v_email text;
begin
  update public.email_unsubscribe_tokens
  set used_at = now()
  where token_hash = p_token_hash and used_at is null and expires_at > now()
  returning user_id into v_user_id;

  if v_user_id is null then
    return null;
  end if;

  -- 與 supabase/functions/_shared/notify.ts 的 DEFAULT_QUIET_HOURS 相同，改一邊要一併改
  insert into public.notification_prefs (user_id, quiet_start, quiet_end)
  values (v_user_id, '22:00', '08:00')
  on conflict (user_id) do nothing;

  select type_prefs -> 'weekly_summary' into v_current
  from public.notification_prefs
  where user_id = v_user_id
  for update;

  -- 沒存過時的預設是只有 App 內（notification.md「每週摘要」；notify.ts 的 DEFAULT_TYPE_PREFS）
  select coalesce(jsonb_agg(c), '[]'::jsonb) into v_channels
  from jsonb_array_elements_text(coalesce(v_current -> 'channels', '["in_app"]'::jsonb)) as c
  where c <> 'email';

  update public.notification_prefs
  set type_prefs = type_prefs || jsonb_build_object(
    'weekly_summary',
    jsonb_build_object(
      'enabled', coalesce((v_current ->> 'enabled')::boolean, true) and jsonb_array_length(v_channels) > 0,
      'channels', v_channels
    )
  )
  where user_id = v_user_id;

  select u.email::text into v_email from auth.users u where u.id = v_user_id;
  return v_email;
end;
$$;

revoke all on function public.unsubscribe_weekly_summary(text) from public, anon, authenticated;
grant execute on function public.unsubscribe_weekly_summary(text) to service_role;
