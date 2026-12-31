-- 同意紀錄（#286；01-member/consent.md「同意紀錄」、01-member/README.md UserConsent）：
-- 哪個帳號在何時同意了哪份條款的哪一版。條款正文與版本清單在 repo（src/legal/、src/types/legal.ts），不在資料庫。
-- 只由 api 函式（service role）新增；沒有 update、delete 的授權，前端角色只讀得到自己的（NFR-CONS-01、NFR-COM-02）。
create table public.user_consents (
  id uuid primary key default gen_random_uuid(),
  -- 隨帳號永久刪除（暫定）
  user_id uuid not null references auth.users (id) on delete cascade,
  document text not null check (document in ('privacy', 'terms', 'location')),
  -- 條款的生效日，等於當時的目前版本
  version date not null,
  -- 由資料庫產生，不收前端或 api 函式給的時間
  agreed_at timestamptz not null default now(),
  -- 同一版重複送出時只留第一筆
  unique (user_id, document, version)
);

comment on table public.user_consents is 'UserConsent：帳號同意條款的紀錄，只新增、不修改（FR-CONS-04）';

alter table public.user_consents enable row level security;
revoke all on public.user_consents from public, anon, authenticated;
grant select on public.user_consents to authenticated;
create policy "user_consents: read own" on public.user_consents
  for select to authenticated using (user_id = (select auth.uid()));

-- service role 預設有全部權限；收回修改與刪除，程式寫錯時也改不到既有紀錄（刪除帳號的 cascade 不受影響）
revoke update, delete, truncate on public.user_consents from service_role;
