-- 登入後 API 的頻率限制（NFR-COM-13）：依使用者帳號、分三類計次，固定一分鐘的時間窗
-- （215-abuse-protection design.md「次數存在 public.api_request_counts，以固定一分鐘的時間窗計算」）。
-- 正式站經 Vercel 轉發，拿不到使用者真正的 IP，所以不依 IP 計算。
-- 表放在 public 但不授權給前端角色、開啟 RLS 且不加政策：只有 service role 讀寫（test:db 也要能調整
-- window_start 模擬時間窗結束，internal 不在 API 開放的 schema），寫法同 password_reset_codes。
-- 每個使用者每類只有一列，時間窗過了就在同一列重新計算，不需要清理。

create table public.api_request_counts (
  user_id uuid not null references auth.users (id) on delete cascade,
  bucket text not null check (bucket in ('read', 'write', 'heavy')),
  window_start timestamptz not null,
  request_count integer not null check (request_count >= 1),
  primary key (user_id, bucket)
);

comment on table public.api_request_counts is
  '登入後 API 的每分鐘計次（NFR-COM-13）：read 為讀取、write 為一般寫入、heavy 為 GPX 匯入與 GPS 上傳';

alter table public.api_request_counts enable row level security;
revoke all on public.api_request_counts from public, anon, authenticated;

-- 計一次請求。未超過 p_limit 回傳 0；超過時回傳距離這個時間窗結束的秒數（1–60，無條件進位），
-- api 函式拿來當 Retry-After。單一 upsert，同時進來的請求不會少算。
create function public.consume_api_quota(p_user_id uuid, p_bucket text, p_limit integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window_start timestamptz;
  v_count integer;
begin
  insert into public.api_request_counts as c (user_id, bucket, window_start, request_count)
  values (p_user_id, p_bucket, now(), 1)
  on conflict (user_id, bucket) do update
    set window_start = case
          when c.window_start <= now() - interval '1 minute' then now()
          else c.window_start
        end,
        request_count = case
          when c.window_start <= now() - interval '1 minute' then 1
          else c.request_count + 1
        end
  returning window_start, request_count into v_window_start, v_count;

  if v_count <= p_limit then
    return 0;
  end if;

  return greatest(
    1,
    least(60, ceil(extract(epoch from (v_window_start + interval '1 minute' - now())))::integer)
  );
end;
$$;

-- 只有 api 函式（service role）可以呼叫；前端不能查或改別人的計次
revoke all on function public.consume_api_quota(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.consume_api_quota(uuid, text, integer) to service_role;
