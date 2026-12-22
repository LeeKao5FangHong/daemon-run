-- 已知裝置（#40；05-notification/notification.md「帳號安全通知」、FR-NOTI-10、KnownDevice）：
-- 登入成功時以長期的裝置 Cookie 識別瀏覽器，只存它的 SHA-256。不認得的裝置登入時發新裝置通知；
-- 帳號第一次登記（註冊後第一次登入、功能上線前註冊的帳號）不發。只給 api 函式（service role）呼叫。

create table internal.known_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  token_hash text not null check (token_hash ~ '^[0-9a-f]{64}$'),
  -- 瀏覽器與作業系統，例如 Chrome／Windows
  label text not null check (char_length(label) between 1 and 60),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (user_id, token_hash)
);

comment on table internal.known_devices is '登入過的瀏覽器（裝置 Cookie 的雜湊），判斷新裝置登入用（FR-NOTI-10）';

-- 登記這次登入的裝置。已知時更新最後使用時間並回傳 false；不認得時新增，
-- 回傳這個帳號原本是否已有其他已知裝置（有才算「新裝置登入」，要發通知）。
create function public.register_login_device(p_user_id uuid, p_token_hash text, p_label text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_had_devices boolean;
begin
  update internal.known_devices
  set last_seen_at = now(), label = p_label
  where user_id = p_user_id and token_hash = p_token_hash;
  if found then
    return false;
  end if;

  -- 同一個帳號同時登入兩次時依序處理，避免兩邊都以為是第一台裝置
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
  -- 拿到鎖之前，同一個裝置的另一個請求可能已經登記好
  if exists (
    select 1 from internal.known_devices where user_id = p_user_id and token_hash = p_token_hash
  ) then
    return false;
  end if;
  select exists (select 1 from internal.known_devices where user_id = p_user_id)
  into v_had_devices;

  insert into internal.known_devices (user_id, token_hash, label)
  values (p_user_id, p_token_hash, p_label);

  return v_had_devices;
end;
$$;

revoke all on function public.register_login_device(uuid, text, text) from public, anon, authenticated;
grant execute on function public.register_login_device(uuid, text, text) to service_role;
