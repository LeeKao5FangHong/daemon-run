-- 鹹酥雞訂單（#216；07-character/shop.md FR-SHOP-07、08、10、11、15，README.md GemOrder）。
-- 付款走綠界全方位金流，入帳只看綠界的付款結果通知（216-ecpay-gem-purchase design.md
-- 「鹹酥雞訂單資料表與綠界訂單編號」「入帳在資料庫函式內單一交易完成」）。兩個函式只給 api 函式（service role）呼叫。

create table public.gem_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  gems integer not null check (gems in (30, 50, 100, 150, 300)),
  -- 1 元 = 1 個，下單當下的價格
  amount_twd integer not null check (amount_twd = gems),
  provider text not null default 'ecpay' check (provider = 'ecpay'),
  -- 送給綠界的 MerchantTradeNo：20 碼內英數、不可重複
  provider_order_id text not null unique check (provider_order_id ~ '^[A-Za-z0-9]{1,20}$'),
  -- 綠界的交易編號（TradeNo），付款通知帶回
  provider_trade_no text unique,
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'failed', 'canceled', 'refunded')),
  payment_type text,
  -- ATM、超商的繳費資訊與期限（#232），本 change 不寫入
  payment_info jsonb,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  check ((status = 'paid') = (paid_at is not null) or status = 'refunded')
);

create index gem_orders_user_created_idx on public.gem_orders (user_id, created_at desc);

comment on table public.gem_orders is '鹹酥雞訂單（GemOrder），付款結果以綠界的通知為準（FR-SHOP-08、11）';

-- 前端權限：只讀自己的訂單（NFR-COM-02）
alter table public.gem_orders enable row level security;
revoke all on public.gem_orders from anon, authenticated;
grant select on public.gem_orders to authenticated;
create policy "gem_orders: read own" on public.gem_orders
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------- 建立訂單（FR-SHOP-07，NFR-SHOP-03） ----------
-- 金額由方案決定，不收前端的金額；方案不在五種內丟錯（api 函式先用 schema 擋下）。
-- 綠界訂單編號：DR + UTC yyMMddHHmmss + 6 碼大寫英數，共 20 碼；撞號時重新產生，最多 3 次。

create function public.create_gem_order(p_user_id uuid, p_gems integer)
returns public.gem_orders
language plpgsql
set search_path = ''
as $$
declare
  created public.gem_orders;
  attempt integer := 0;
begin
  if p_gems is null or p_gems not in (30, 50, 100, 150, 300) then
    raise exception 'invalid gem pack: %', p_gems using errcode = '22023';
  end if;

  loop
    attempt := attempt + 1;
    begin
      insert into public.gem_orders (user_id, gems, amount_twd, provider_order_id)
      values (
        p_user_id,
        p_gems,
        p_gems,
        'DR' || to_char(now() at time zone 'UTC', 'YYMMDDHH24MISS')
          || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
      )
      returning * into created;
      return created;
    exception when unique_violation then
      if attempt >= 3 then
        raise;
      end if;
    end;
  end loop;
end;
$$;

revoke all on function public.create_gem_order(uuid, integer) from public, anon, authenticated;
grant execute on function public.create_gem_order(uuid, integer) to service_role;

-- ---------- 付款結果入帳（FR-SHOP-08、10、11、15） ----------
-- 呼叫前 api 函式已驗過檢查碼與模擬付款。鎖住訂單後依序判斷，回傳 { result }：
-- not_found、duplicate（已入帳，不動餘額）、amount_mismatch（訂單不變）、
-- ignored（已取消或已退款）、failed（付款失敗，訂單改 failed）、paid（入帳）。

create function public.settle_gem_order(
  p_provider_order_id text,
  p_trade_no text,
  p_trade_amt integer,
  p_is_success boolean,
  p_payment_type text
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  ord public.gem_orders;
  wallet public.wallets;
begin
  select * into ord from public.gem_orders o where o.provider_order_id = p_provider_order_id for update;
  if not found then
    return jsonb_build_object('result', 'not_found');
  end if;

  if ord.status = 'paid' then
    return jsonb_build_object('result', 'duplicate', 'orderId', ord.id);
  end if;
  if ord.status in ('canceled', 'refunded') then
    return jsonb_build_object('result', 'ignored', 'orderId', ord.id);
  end if;
  if p_trade_amt is distinct from ord.amount_twd then
    return jsonb_build_object('result', 'amount_mismatch', 'orderId', ord.id);
  end if;

  if not p_is_success then
    update public.gem_orders o set status = 'failed' where o.id = ord.id and o.status = 'pending';
    return jsonb_build_object('result', 'failed', 'orderId', ord.id);
  end if;

  update public.gem_orders o
  set status = 'paid', provider_trade_no = p_trade_no, payment_type = p_payment_type, paid_at = now()
  where o.id = ord.id;

  wallet := internal.lock_wallet(ord.user_id);
  update public.wallets w
  set gem_balance = w.gem_balance + ord.gems, updated_at = now()
  where w.user_id = ord.user_id
  returning * into wallet;

  insert into public.wallet_ledger (user_id, currency, delta, reason, ref_id, balance_after)
  values (ord.user_id, 'gem', ord.gems, 'gem_purchase', ord.id::text, wallet.gem_balance);

  return jsonb_build_object('result', 'paid', 'orderId', ord.id);
end;
$$;

revoke all on function public.settle_gem_order(text, text, integer, boolean, text) from public, anon, authenticated;
grant execute on function public.settle_gem_order(text, text, integer, boolean, text) to service_role;
