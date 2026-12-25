-- 個人存取金鑰的可讀範圍（#250）：建立時勾選，金鑰只能讀勾選的範圍。
-- 既有金鑰（#247）沒有範圍欄位，預設視為全部範圍，行為不變。
-- records：運動紀錄（列表、詳情、最長距離）；trends：趨勢；tags：標籤。

alter table public.access_keys
  add column scopes text[] not null default array['records', 'trends', 'tags'];

alter table public.access_keys
  add constraint access_keys_scopes_valid
  check (cardinality(scopes) >= 1 and scopes <@ array['records', 'trends', 'tags']);

comment on column public.access_keys.scopes is '金鑰可讀的範圍，至少一項（#250）';

-- 使用者端的 client 只能讀自己的金鑰，欄位權限要補上新欄位
grant select (scopes) on public.access_keys to authenticated;
