-- 購買鹹酥雞通知（05-notification/notification.md FR-NOTI-12）：付款成功入帳或付款失敗時，
-- 在入帳的同一個交易寫一則 App 內通知。不可關、不受勿擾時段與同類型 24 小時一則限制，所以不經過 createNotification

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'idle_check', 'auto_ended', 'workout_reminder', 'weekly_goal', 'weekly_summary',
  'personal_record', 'ramp_up', 'badge_earned', 'account_security', 'friend_nudge', 'friend_request', 'gem_purchase'
));

create or replace function public.settle_gem_order(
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
    -- 只在 pending 變 failed 時發通知；重送的失敗通知不再發（FR-NOTI-12）
    if found then
      insert into public.notifications (user_id, type, channels, title, body, link)
      values (
        ord.user_id, 'gem_purchase', array['in_app'], '鹹酥雞付款失敗',
        ord.gems || ' 個鹹酥雞付款失敗，沒有扣款，可以重新購買', '/shop?tab=gem'
      );
    end if;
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

  -- 與入帳同一個交易：重送的成功通知在上面回傳 duplicate，不會再發（FR-NOTI-12）
  insert into public.notifications (user_id, type, channels, title, body, link)
  values (
    ord.user_id, 'gem_purchase', array['in_app'], '購買鹹酥雞完成',
    '已購買 ' || ord.gems || ' 個鹹酥雞，目前共 ' || wallet.gem_balance || ' 個', '/shop?tab=gem'
  );

  return jsonb_build_object('result', 'paid', 'orderId', ord.id);
end;
$$;

