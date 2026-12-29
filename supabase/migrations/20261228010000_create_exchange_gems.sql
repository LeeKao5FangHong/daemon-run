-- #266 鹹酥雞兌換荷包蛋（07-character/coins.md：FR-COIN-09、27，NFR-COIN-03、04）
--
-- 回傳 { coinBalance, gemBalance } 或 { error }：
-- invalid_request（數量不是 1 以上）、insufficient_gems（鹹酥雞不足，餘額不變）、
-- conflict（同一個 request_id 換了數量、屬於別人或用在別的操作）。
-- 同一個 request_id 重送：回傳目前的餘額，不再兌換。
--
-- 兩筆流水（扣鹹酥雞、加荷包蛋）的 ref_id 都是這次的兌換編號，直接用 request_id；
-- request_id 有 unique 限制，所以只寫在扣鹹酥雞那一筆。不寫 coin_grants，兌換不算進煎蛋的累計（FR-COIN-27）。

create function public.exchange_gems(p_user_id uuid, p_gems integer, p_request_id uuid)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  -- 匯率由後端決定（NFR-COIN-04）：1 個鹹酥雞換 1 個荷包蛋
  coins_per_gem constant integer := 1;
  wallet public.wallets;
  request_row public.wallet_ledger;
begin
  if p_gems is null or p_gems < 1 then
    return jsonb_build_object('error', 'invalid_request');
  end if;

  -- 先鎖錢包：同一使用者的請求依序處理，同時送出的重送才看得到前一次的流水
  wallet := internal.lock_wallet(p_user_id);

  select * into request_row from public.wallet_ledger l where l.request_id = p_request_id;
  if found then
    if request_row.user_id <> p_user_id
      or request_row.reason <> 'exchange'
      or request_row.currency <> 'gem'
      or request_row.delta <> -p_gems then
      return jsonb_build_object('error', 'conflict');
    end if;
    return jsonb_build_object('coinBalance', wallet.coin_balance, 'gemBalance', wallet.gem_balance);
  end if;

  if wallet.gem_balance < p_gems then
    return jsonb_build_object('error', 'insufficient_gems');
  end if;

  update public.wallets w
  set gem_balance = w.gem_balance - p_gems,
    coin_balance = w.coin_balance + p_gems * coins_per_gem,
    updated_at = now()
  where w.user_id = p_user_id
  returning * into wallet;

  insert into public.wallet_ledger (user_id, currency, delta, reason, ref_id, balance_after, request_id)
  values
    (p_user_id, 'gem', -p_gems, 'exchange', p_request_id::text, wallet.gem_balance, p_request_id),
    (p_user_id, 'coin', p_gems * coins_per_gem, 'exchange', p_request_id::text, wallet.coin_balance, null);

  return jsonb_build_object('coinBalance', wallet.coin_balance, 'gemBalance', wallet.gem_balance);
end;
$$;

revoke all on function public.exchange_gems(uuid, integer, uuid) from public, anon, authenticated;
grant execute on function public.exchange_gems(uuid, integer, uuid) to service_role;
