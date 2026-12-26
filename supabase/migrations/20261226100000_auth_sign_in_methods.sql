-- 帳號設定要知道這個帳號「有沒有設密碼」「有沒有連 Google」（FR-ACC-11、FR-AUTH-20）：
-- 用 Google 建立的帳號沒有密碼，要隱藏修改密碼、刪除帳號改用 Google 重新確認。
-- 密碼只存在 auth.users.encrypted_password（API 不會回傳），所以用 security definer 函式讀。
-- 沒有這個使用者時不回傳任何列，呼叫端當作兩者皆無。
create function public.auth_sign_in_methods(p_user_id uuid)
returns table (has_password boolean, google_linked boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce(u.encrypted_password, '') <> '',
    exists (
      select 1 from auth.identities i
      where i.user_id = u.id and i.provider = 'google'
    )
  from auth.users u
  where u.id = p_user_id;
$$;

-- 只有 api 函式（service role）可以呼叫
revoke all on function public.auth_sign_in_methods(uuid) from public, anon, authenticated;
grant execute on function public.auth_sign_in_methods(uuid) to service_role;
