-- 取消刪除帳號（FR-ACC-04）：待刪除期間登入的使用者清除自己的 deletion_requested_at。
-- authenticated 沒有更新 deletion_requested_at 的欄位權限（避免前端自行申請或延後刪除），
-- 所以用 security definer 代為更新，且只更新 auth.uid() 那一列。
create function public.cancel_account_deletion()
returns jsonb
language sql
security definer
set search_path = ''
as $$
  with updated as (
    update public.profiles
    set deletion_requested_at = null
    where id = (select auth.uid()) and deletion_requested_at is not null
    returning id
  )
  select jsonb_build_object('cancelled', exists (select 1 from updated));
$$;

revoke all on function public.cancel_account_deletion() from public, anon;
grant execute on function public.cancel_account_deletion() to authenticated, service_role;
