-- 忘記密碼的 6 位數驗證碼（FR-AUTH-09、AC-AUTH-12、15、16）與註冊信箱狀態，
-- 見 64-align-member-api design.md「忘記密碼用 Supabase 的 recovery OTP，次數與間隔在 API 計數」
-- 與「用 service role 函式查信箱狀態，決定 email_taken 或取代未驗證帳號」。
-- Email 以小寫後的 SHA-256 存，未註冊的 Email 也計算（NFR-AUTH-02）。
-- 表放在 public 但不授權給前端角色、開啟 RLS 且不加政策：只有 service role 讀寫（test:db 也要能調整 sent_at
-- 模擬過期，internal 不在 API 開放的 schema）。

create table public.password_reset_codes (
  email_hash text primary key check (email_hash ~ '^[0-9a-f]{64}$'),
  sent_at timestamptz not null,
  failed_attempts integer not null default 0 check (failed_attempts between 0 and 3),
  consumed_at timestamptz
);

comment on table public.password_reset_codes is '每個 Email 最近一次申請的驗證碼：申請時間、輸錯次數、使用時間';

alter table public.password_reset_codes enable row level security;
revoke all on public.password_reset_codes from public, anon, authenticated;

-- 申請驗證碼：距上次申請未滿 60 秒回傳 false（AC-AUTH-16）；否則重設這一列並回傳 true
create function public.request_password_reset_code(p_email_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sent_at timestamptz;
begin
  select sent_at into v_sent_at
  from public.password_reset_codes
  where email_hash = p_email_hash
  for update;

  if v_sent_at is not null and v_sent_at > now() - interval '60 seconds' then
    return false;
  end if;

  insert into public.password_reset_codes (email_hash, sent_at, failed_attempts, consumed_at)
  values (p_email_hash, now(), 0, null)
  on conflict (email_hash) do update
    set sent_at = excluded.sent_at, failed_attempts = 0, consumed_at = null;
  return true;
end;
$$;

-- 驗證碼是否還能用：沒有申請過、超過 30 分鐘、已使用或已輸錯 3 次都回傳 false（AC-AUTH-12）
create function public.password_reset_code_usable(p_email_hash text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.password_reset_codes
    where email_hash = p_email_hash
      and sent_at > now() - interval '30 minutes'
      and consumed_at is null
      and failed_attempts < 3
  );
$$;

-- 記一次輸錯，回傳剩餘次數（AC-AUTH-15）；回傳 0 表示已失效
create function public.record_password_reset_failure(p_email_hash text)
returns integer
language sql
security definer
set search_path = ''
as $$
  update public.password_reset_codes
  set failed_attempts = least(failed_attempts + 1, 3)
  where email_hash = p_email_hash
  returning 3 - failed_attempts;
$$;

-- 驗證碼正確：標記已使用，之後不能再用（只能用一次）
create function public.consume_password_reset_code(p_email_hash text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.password_reset_codes
  set consumed_at = now()
  where email_hash = p_email_hash;
$$;

-- 註冊第一步用：這個信箱沒有帳號（none）、有帳號但未驗證（unverified）、已驗證（verified），
-- 以及帳號 id（取代未驗證帳號時要刪除它）
create function public.auth_email_status(p_email text)
returns table (status text, user_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select
    case
      when u.id is null then 'none'
      when u.email_confirmed_at is null then 'unverified'
      else 'verified'
    end,
    u.id
  from (select 1) as one
  left join auth.users u on lower(u.email) = lower(btrim(p_email));
$$;

-- 只有 api 函式（service role）可以呼叫
revoke all on function public.request_password_reset_code(text) from public, anon, authenticated;
revoke all on function public.password_reset_code_usable(text) from public, anon, authenticated;
revoke all on function public.record_password_reset_failure(text) from public, anon, authenticated;
revoke all on function public.consume_password_reset_code(text) from public, anon, authenticated;
revoke all on function public.auth_email_status(text) from public, anon, authenticated;
grant execute on function public.request_password_reset_code(text) to service_role;
grant execute on function public.password_reset_code_usable(text) to service_role;
grant execute on function public.record_password_reset_failure(text) to service_role;
grant execute on function public.consume_password_reset_code(text) to service_role;
grant execute on function public.auth_email_status(text) to service_role;

-- 頭像已從規格移除（#47）：刪除政策。bucket 與檔案不能用 SQL 刪除，改用 Storage API
-- （design.md「頭像 bucket 先用 Storage API 清空再移除」）。
drop policy if exists "avatars: read own" on storage.objects;
drop policy if exists "avatars: insert own" on storage.objects;
drop policy if exists "avatars: update own" on storage.objects;
