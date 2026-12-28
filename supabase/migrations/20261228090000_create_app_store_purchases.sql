-- App 內購買鹹酥雞（#241 PoC）：App 版不能用綠界，付款在 App 商店（Google Play、App Store）完成，
-- App 把購買憑證送到後端驗證後入帳。目前只有測試商店（store = 'test'），只在開了測試工具的環境可用。
-- 規格還沒寫 App 的儲值（#238 待補），這張表與函式是技術驗證用。

-- 一筆 App 商店的購買：同一個商店的同一個購買憑證只入帳一次（重送、App 重開後補送都靠它去重）
create table public.app_store_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  store text not null check (store in ('test', 'google_play', 'app_store')),
  product_id text not null,
  purchase_token text not null,
  gems integer not null check (gems > 0),
  created_at timestamptz not null default now(),
  unique (store, purchase_token)
);

create index app_store_purchases_user_created_idx on public.app_store_purchases (user_id, created_at desc);

alter table public.app_store_purchases enable row level security;
revoke all on public.app_store_purchases from anon, authenticated;
grant select on public.app_store_purchases to authenticated;
create policy "app_store_purchases: read own" on public.app_store_purchases
  for select to authenticated using (user_id = (select auth.uid()));

-- 入帳一筆已驗證的購買：寫購買紀錄、增加鹹酥雞、寫一筆流水（reason gem_purchase），在同一個交易。
-- 個數由後端依商品代碼決定後傳入，不採用 App 送來的個數。
-- 回傳 { coinBalance, gemBalance, gems, isCredited } 或 { error: 'conflict' }：
-- 同一個憑證重送回傳目前餘額、isCredited false；憑證已被別的帳號或別的商品用過回傳 conflict。
create function public.credit_app_store_purchase(
  p_user_id uuid,
  p_store text,
  p_product_id text,
  p_purchase_token text,
  p_gems integer
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  wallet public.wallets;
  existing public.app_store_purchases;
  purchase_id uuid;
begin
  -- 先鎖錢包：同一使用者的請求依序處理
  wallet := internal.lock_wallet(p_user_id);

  insert into public.app_store_purchases (user_id, store, product_id, purchase_token, gems)
  values (p_user_id, p_store, p_product_id, p_purchase_token, p_gems)
  on conflict (store, purchase_token) do nothing
  returning id into purchase_id;

  if purchase_id is null then
    select * into existing from public.app_store_purchases p
    where p.store = p_store and p.purchase_token = p_purchase_token;
    if existing.user_id <> p_user_id or existing.product_id <> p_product_id then
      return jsonb_build_object('error', 'conflict');
    end if;
    return jsonb_build_object(
      'coinBalance', wallet.coin_balance,
      'gemBalance', wallet.gem_balance,
      'gems', existing.gems,
      'isCredited', false
    );
  end if;

  update public.wallets w
  set gem_balance = w.gem_balance + p_gems, updated_at = now()
  where w.user_id = p_user_id
  returning * into wallet;

  insert into public.wallet_ledger (user_id, currency, delta, reason, ref_id, balance_after)
  values (p_user_id, 'gem', p_gems, 'gem_purchase', purchase_id::text, wallet.gem_balance);

  return jsonb_build_object(
    'coinBalance', wallet.coin_balance,
    'gemBalance', wallet.gem_balance,
    'gems', p_gems,
    'isCredited', true
  );
end;
$$;

revoke all on function public.credit_app_store_purchase(uuid, text, text, text, integer) from public, anon, authenticated;
grant execute on function public.credit_app_store_purchase(uuid, text, text, text, integer) to service_role;
