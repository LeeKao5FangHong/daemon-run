-- 個人存取金鑰的最近呼叫紀錄（#251）：每把金鑰只留最近 100 筆，讓使用者判斷是不是自己的工具在用。
-- 只記時間、方法、路徑（不含查詢參數）、狀態碼與遮蔽後的來源；不記金鑰、請求內容與回應內容。
-- 寫入只由 api 函式（service role）呼叫 record_access_key_call，使用者本人只能讀自己的。

create table public.access_key_logs (
  id bigint generated always as identity primary key,
  key_id uuid not null references public.access_keys (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now(),
  method text not null check (char_length(method) between 3 and 7),
  path text not null check (char_length(path) <= 200),
  status smallint not null check (status between 100 and 599),
  -- 遮蔽後的來源（IPv4 最後一段、IPv6 後半段不留），只用來辨認是不是自己的網路
  ip_hint text check (char_length(ip_hint) <= 45)
);

comment on table public.access_key_logs is '個人存取金鑰最近的呼叫，每把最多 100 筆（#251）';

create index access_key_logs_key_id_idx on public.access_key_logs (key_id, id desc);

alter table public.access_key_logs enable row level security;

create policy access_key_logs_select_own on public.access_key_logs
  for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.access_key_logs from anon, authenticated;
grant select (id, key_id, user_id, at, method, path, status, ip_hint)
  on public.access_key_logs to authenticated;

-- 寫入一筆並只留這把金鑰最近 100 筆；同一個交易內做完，不會留下超過上限的資料
create function public.record_access_key_call(
  p_key_id uuid,
  p_user_id uuid,
  p_method text,
  p_path text,
  p_status integer,
  p_ip_hint text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- 同一把金鑰的寫入排隊：同時進來的呼叫看不到彼此未提交的資料，不鎖會留下超過上限的筆數
  perform pg_advisory_xact_lock(hashtextextended(p_key_id::text, 0));

  insert into public.access_key_logs (key_id, user_id, method, path, status, ip_hint)
  values (p_key_id, p_user_id, p_method, left(p_path, 200), p_status, p_ip_hint);

  delete from public.access_key_logs
  where key_id = p_key_id
    and id not in (
      select id from public.access_key_logs
      where key_id = p_key_id
      order by id desc
      limit 100
    );
end;
$$;

revoke all on function public.record_access_key_call(uuid, uuid, text, text, integer, text)
  from public, anon, authenticated;
grant execute on function public.record_access_key_call(uuid, uuid, text, text, integer, text)
  to service_role;
