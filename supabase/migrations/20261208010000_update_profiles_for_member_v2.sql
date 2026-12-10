-- 會員規格改版（#64，64-align-member-api design.md「profiles 欄位改版」）：
-- 新增性別、身高（FR-AUTH-02、05、FR-PROF-01），體重範圍改 20–200 kg，移除出生年與頭像。
-- 改版前建立的 dev 帳號沒有性別、身高，所以欄位允許 null；建立角色的 API 要求必填。

alter table public.profiles
  add column gender text check (gender in ('male', 'female', 'undisclosed')),
  add column height_cm numeric(4, 1) check (height_cm between 100 and 250);

-- not valid：舊資料超出新範圍時 migration 不失敗，新寫入才檢查
alter table public.profiles drop constraint profiles_weight_kg_check;
alter table public.profiles
  add constraint profiles_weight_kg_check check (weight_kg between 20 and 200) not valid;

-- 欄位層級的授權隨欄位一起刪除
alter table public.profiles drop column birth_year, drop column avatar_url;

comment on column public.profiles.default_activity_type is '預設 walk（01-member/README.md）';

-- 建立角色只能經由 API（design.md「建立角色由 API 以 service role 寫入，前端角色不能直接新增 profiles」），
-- 避免未驗證信箱的帳號直接新增 profiles。撤銷表的 insert 也會撤銷欄位層級的 insert。
revoke insert on public.profiles from authenticated;
drop policy "profiles: insert own" on public.profiles;

grant update (gender, height_cm) on public.profiles to authenticated;
