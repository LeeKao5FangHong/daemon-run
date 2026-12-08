-- 登入失敗鎖定（NFR-AUTH-03）：同一 Email 連續 5 次失敗後鎖定 15 分鐘，成功登入時歸零。
-- Supabase Auth 只有依 IP 的頻率限制，所以由 api 函式在登入前後呼叫下列函式（21-supabase-schema design.md
-- 「登入失敗鎖定在 API 計算」）。Email 以小寫後的 SHA-256 存，不存明文；不存在的 Email 也計數（NFR-AUTH-02）。

create table internal.login_attempts (
  email_hash text primary key check (email_hash ~ '^[0-9a-f]{64}$'),
  failed_count integer not null default 0 check (failed_count >= 0),
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

comment on table internal.login_attempts is '依 Email 雜湊記錄連續登入失敗次數與鎖定時間（NFR-AUTH-03）';

-- 目前鎖定到何時；沒有鎖定時回傳 null
create function public.login_locked_until(p_email_hash text)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select locked_until
  from internal.login_attempts
  where email_hash = p_email_hash and locked_until > now();
$$;

-- 記一次失敗；累計到 5 次時鎖定 15 分鐘並把次數歸零。回傳鎖定到何時（未鎖定為 null）
create function public.record_login_failure(p_email_hash text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_locked_until timestamptz;
begin
  insert into internal.login_attempts as a (email_hash, failed_count, updated_at)
  values (p_email_hash, 1, now())
  on conflict (email_hash) do update
    set failed_count = case
          -- 上一次鎖定已過期：重新從 1 開始算
          when a.locked_until is not null and a.locked_until <= now() then 1
          else a.failed_count + 1
        end,
        locked_until = case when a.locked_until <= now() then null else a.locked_until end,
        updated_at = now()
  returning failed_count into v_count;

  if v_count >= 5 then
    v_locked_until := now() + interval '15 minutes';
    update internal.login_attempts
    set failed_count = 0, locked_until = v_locked_until
    where email_hash = p_email_hash;
  end if;

  return v_locked_until;
end;
$$;

-- 登入成功：清除失敗紀錄
create function public.clear_login_failures(p_email_hash text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from internal.login_attempts where email_hash = p_email_hash;
$$;

-- 只有 api 函式（service role）可以呼叫；前端不能查或重設別人的鎖定狀態
revoke all on function public.login_locked_until(text) from public, anon, authenticated;
revoke all on function public.record_login_failure(text) from public, anon, authenticated;
revoke all on function public.clear_login_failures(text) from public, anon, authenticated;
grant execute on function public.login_locked_until(text) to service_role;
grant execute on function public.record_login_failure(text) to service_role;
grant execute on function public.clear_login_failures(text) to service_role;
