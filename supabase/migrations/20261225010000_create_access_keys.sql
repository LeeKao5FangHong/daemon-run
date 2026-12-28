-- 個人存取金鑰（#247）：給 MCP 等外部工具唯讀呼叫 API 用的長期憑證，不必複製只有 1 小時效期的登入憑證。
-- 資料庫只存金鑰的 SHA-256，不存明文；明文只在建立當下回傳一次。
-- 驗證金鑰、建立金鑰由 api 函式以 service role 執行；使用者本人只能讀（不含雜湊）與刪除自己的金鑰。

create table public.access_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  -- 明文開頭幾個字（含固定前綴 drk_），列表辨認用
  prefix text not null check (char_length(prefix) between 4 and 16),
  key_hash text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  -- null 表示不過期
  expires_at timestamptz,
  last_used_at timestamptz
);

comment on table public.access_keys is '個人存取金鑰（唯讀），只存雜湊（#247）';

create index access_keys_user_id_idx on public.access_keys (user_id);

alter table public.access_keys enable row level security;

-- 只能讀、刪自己的金鑰；新增與更新最後使用時間只由 service role 做
create policy access_keys_select_own on public.access_keys
  for select to authenticated using (user_id = (select auth.uid()));
create policy access_keys_delete_own on public.access_keys
  for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.access_keys from anon, authenticated;
-- 不含 key_hash：雜湊也不讓使用者端的 client 讀到
grant select (id, user_id, name, prefix, created_at, expires_at, last_used_at)
  on public.access_keys to authenticated;
grant delete on public.access_keys to authenticated;
