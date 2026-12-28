-- 襪子類、活動款與八件新道具（docs/specs/07-character：README「Accessory」、coins.md「活動款」「道具取得方式與價格」）。
-- 新增服飾只要新增資料：活動款用 event_start / event_end 與 unlock_rule，不改程式。
-- 已推上去的 migration 不能改，所以這裡用新的 migration 擴充。

-- ---------- 資料表 ----------

-- 先拿掉舊的 check（類別只有三種、取得方式只有基本款與目標款、目標款一定有條件）
do $$
declare
  rule record;
begin
  for rule in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.accessories'::regclass
      and c.contype = 'c'
      and (pg_get_constraintdef(c.oid) like '%category%'
        or pg_get_constraintdef(c.oid) like '%acquire%')
  loop
    execute format('alter table public.accessories drop constraint %I', rule.conname);
  end loop;
end;
$$;

alter table public.accessories
  add column event_start date,
  add column event_end date;

alter table public.accessories
  add constraint accessories_category_check
    -- special（特殊）是規格之外新增的類別（暫定）
    check (category in ('face', 'hat', 'accessory', 'sock', 'special')),
  add constraint accessories_acquire_check
    check (acquire in ('basic', 'goal', 'event')),
  -- 基本款沒有條件、目標款一定有條件、活動款的免費條件可以不設（coins.md「活動款」）
  -- 不能叫 accessories_unlock_rule_check：那是 create_character_system 中 unlock_rule 欄位（jsonb 型別）檢查自動產生的名稱，上面沒有刪掉它
  add constraint accessories_acquire_unlock_rule_check
    check (
      (acquire = 'basic' and unlock_rule is null)
      or (acquire = 'goal' and unlock_rule is not null)
      or acquire = 'event'
    ),
  -- 活動款一定有活動期間，其他類型沒有；兩天都含，結束日不早於開始日
  add constraint accessories_event_period_check
    check (
      (acquire = 'event' and event_start is not null and event_end is not null and event_end >= event_start)
      or (acquire <> 'event' and event_start is null and event_end is null)
    );

alter table public.character_looks
  add column sock_id text references public.accessories (id),
  add column special_id text references public.accessories (id);

-- ---------- 儲存造型：多一類襪子 ----------

drop function public.save_character_look(uuid, text, text, text, text);

create function public.save_character_look(
  p_user_id uuid,
  p_color_id text,
  p_face_id text,
  p_hat_id text,
  p_accessory_id text,
  p_sock_id text,
  p_special_id text
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  saved public.character_looks;
begin
  if not exists (
    select 1 from public.character_colors c
    where c.id = p_color_id
      and (c.acquire = 'default'
        or exists (select 1 from public.user_colors u where u.user_id = p_user_id and u.color_id = c.id))
  ) then
    return jsonb_build_object('error', 'item_not_owned');
  end if;

  -- 活動結束後已擁有的照常能穿，所以只看擁有與類別
  if exists (
    select 1
    from (values
      ('face', p_face_id), ('hat', p_hat_id), ('accessory', p_accessory_id), ('sock', p_sock_id),
      ('special', p_special_id)
    ) as wanted (category, id)
    where wanted.id is not null
      and not exists (
        select 1 from public.accessories a
        join public.user_accessories u on u.accessory_id = a.id and u.user_id = p_user_id
        where a.id = wanted.id and a.category = wanted.category
      )
  ) then
    return jsonb_build_object('error', 'item_not_owned');
  end if;

  insert into public.character_looks as l
    (user_id, color_id, face_id, hat_id, accessory_id, sock_id, special_id, updated_at)
  values (p_user_id, p_color_id, p_face_id, p_hat_id, p_accessory_id, p_sock_id, p_special_id, now())
  on conflict (user_id) do update
    set color_id = excluded.color_id, face_id = excluded.face_id, hat_id = excluded.hat_id,
      accessory_id = excluded.accessory_id, sock_id = excluded.sock_id,
      special_id = excluded.special_id, updated_at = excluded.updated_at
  returning * into saved;

  return jsonb_build_object(
    'colorId', saved.color_id,
    'faceId', saved.face_id,
    'hatId', saved.hat_id,
    'accessoryId', saved.accessory_id,
    'sockId', saved.sock_id,
    'specialId', saved.special_id,
    'updatedAt', (extract(epoch from saved.updated_at) * 1000)::bigint
  );
end;
$$;

revoke all on function public.save_character_look(uuid, text, text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.save_character_look(uuid, text, text, text, text, text, text)
  to service_role;

-- 好友看到的造型也要有襪子
create or replace function internal.friend_look(p_user_id uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'colorId', coalesce(l.color_id, 'default'),
    'faceId', l.face_id,
    'hatId', l.hat_id,
    'accessoryId', l.accessory_id,
    'sockId', l.sock_id,
    'specialId', l.special_id
  )
  from (select 1) as one
  left join public.character_looks l on l.user_id = p_user_id
$$;

-- ---------- 活動期間 ----------

-- 使用者目前時區的今天；沒有個人資料時用台北
create function internal.character_today(p_user_id uuid)
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone coalesce(
    (select p.timezone from public.profiles p where p.id = p_user_id), 'Asia/Taipei'))::date;
$$;

revoke all on function internal.character_today(uuid) from public, anon, authenticated;
grant execute on function internal.character_today(uuid) to service_role;

-- ---------- 購買：活動款只在活動期間內能買 ----------

create or replace function public.purchase_character_item(
  p_user_id uuid,
  p_item_kind text,
  p_item_id text,
  p_request_id uuid
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  wallet public.wallets;
  item_price integer;
  is_owned boolean;
  request_owner uuid;
  request_reason text;
  request_item text;
  today date := internal.character_today(p_user_id);
begin
  if p_item_kind = 'accessory' then
    -- 活動款：活動開始前與結束後，未擁有的人買不到（購買 API 也拒絕）
    select a.price into item_price
    from public.accessories a
    where a.id = p_item_id and a.status = 'active'
      and (a.acquire <> 'event' or today between a.event_start and a.event_end);
    is_owned := exists (
      select 1 from public.user_accessories u where u.user_id = p_user_id and u.accessory_id = p_item_id
    );
  elsif p_item_kind = 'color' then
    select c.price into item_price from public.character_colors c
    where c.id = p_item_id and c.status = 'active' and c.acquire <> 'default';
    is_owned := exists (select 1 from public.user_colors u where u.user_id = p_user_id and u.color_id = p_item_id);
  end if;

  -- 先鎖錢包：同一使用者的請求依序處理，重送的請求才看得到前一次的流水
  wallet := internal.lock_wallet(p_user_id);

  select l.user_id, l.reason, l.ref_id into request_owner, request_reason, request_item
  from public.wallet_ledger l where l.request_id = p_request_id;
  if found then
    if request_owner <> p_user_id then
      return jsonb_build_object('error', 'not_found');
    end if;
    -- 同一個請求識別碼換了物品：不是重送，回錯誤，不能回成「買到了」
    if request_reason <> 'item_purchase' or request_item <> p_item_id then
      return jsonb_build_object('error', 'conflict');
    end if;
    return jsonb_build_object('coinBalance', wallet.coin_balance, 'gemBalance', wallet.gem_balance);
  end if;

  -- 已擁有的活動款活動結束後也要回「已擁有」，所以先判斷擁有
  if is_owned then
    return jsonb_build_object('error', 'already_owned');
  end if;
  if item_price is null then
    return jsonb_build_object('error', 'not_found');
  end if;
  if wallet.coin_balance < item_price then
    return jsonb_build_object('error', 'insufficient_coins', 'shortfall', item_price - wallet.coin_balance);
  end if;

  update public.wallets w
  set coin_balance = w.coin_balance - item_price, updated_at = now()
  where w.user_id = p_user_id
  returning * into wallet;

  insert into public.wallet_ledger (user_id, currency, delta, reason, ref_id, balance_after, request_id)
  values (p_user_id, 'coin', -item_price, 'item_purchase', p_item_id, wallet.coin_balance, p_request_id);

  if p_item_kind = 'accessory' then
    insert into public.user_accessories (user_id, accessory_id, source) values (p_user_id, p_item_id, 'purchase');
  else
    insert into public.user_colors (user_id, color_id, source) values (p_user_id, p_item_id, 'purchase');
  end if;

  return jsonb_build_object('coinBalance', wallet.coin_balance, 'gemBalance', wallet.gem_balance);
end;
$$;

-- ---------- 進度：累計荷包蛋、活動期間的次數 ----------

-- 原本的進度函式改名保留，外面再加「累計獲得的荷包蛋」（煎蛋：coins.md，從上線日開始累計）
alter function internal.character_progress(uuid) rename to character_progress_base;

create function internal.character_progress(p_user_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select internal.character_progress_base(p_user_id) || jsonb_build_object(
    'coin_earned_total',
    (select coalesce(sum(g.amount), 0) from public.coin_grants g where g.user_id = p_user_id)
  );
$$;

revoke all on function internal.character_progress(uuid) from public, anon, authenticated;
grant execute on function internal.character_progress(uuid) to service_role;
revoke all on function internal.character_progress_base(uuid) from public, anon, authenticated;
grant execute on function internal.character_progress_base(uuid) to service_role;

-- 活動款的進度（coins.md「活動款」的計算範圍）：只算 localDate 在活動期間內、
-- 而且在活動結束前新增的紀錄與目標獎勵；結束後才補登的不算。其餘條件同目標款（最近 7 天補登、未隱藏、未刪除）。
-- 回傳 { event_activity_count, event_goal_met_count }。
create function internal.character_event_progress(p_user_id uuid, p_start date, p_end date)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with tz as (
    select coalesce((select p.timezone from public.profiles p where p.id = p_user_id), 'Asia/Taipei') as name
  )
  select jsonb_build_object(
    'event_activity_count', (
      select count(*)
      from public.activities a, tz
      where a.user_id = p_user_id
        and not a.hidden
        and a.deleted_at is null
        and a.status <> 'recording'
        and a.local_date between p_start and p_end
        and a.local_date between (a.created_at at time zone a.timezone)::date - 6
          and (a.created_at at time zone a.timezone)::date
        and (a.created_at at time zone tz.name)::date <= p_end
    ),
    'event_goal_met_count', (
      select count(*)
      from public.coin_grants g, tz
      where g.user_id = p_user_id
        and g.type = 'daily_goal'
        and g.local_date between p_start and p_end
        and (g.created_at at time zone tz.name)::date <= p_end
    )
  );
$$;

revoke all on function internal.character_event_progress(uuid, date, date) from public, anon, authenticated;
grant execute on function internal.character_event_progress(uuid, date, date) to service_role;

-- 前端呼叫：只回傳登入者自己的活動進度
create function public.get_character_event_progress(p_start date, p_end date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when (select auth.uid()) is null then '{}'::jsonb
    else internal.character_event_progress((select auth.uid()), p_start, p_end) end;
$$;

revoke all on function public.get_character_event_progress(date, date) from public, anon;
grant execute on function public.get_character_event_progress(date, date) to authenticated, service_role;

-- ---------- 八件新道具（coins.md「道具取得方式與價格」） ----------

insert into public.accessories
  (id, name, category, acquire, price, unlock_rule, event_start, event_end, sort_order)
values
  ('rubber-duck', '洗澡小鴨', 'hat', 'basic', 90, null, null, null, 9),
  ('fried-egg', '煎蛋', 'hat', 'goal', 200, '{"metric": "coin_earned_total", "threshold": 500}', null, null, 10),
  ('swirl-glasses', '圈圈眼鏡', 'face', 'basic', 60, null, null, null, 5),
  ('red-stripe-socks', '白底紅條紋襪子', 'sock', 'basic', 60, null, null, null, 1),
  -- 2026 聖誕活動：2026-12-01 到 2027-01-31
  ('santa-hat', '聖誕帽', 'hat', 'event', 150, '{"metric": "event_activity_count", "threshold": 5}', '2026-12-01', '2027-01-31', 11),
  ('reindeer-antlers', '馴鹿角', 'accessory', 'event', 200, '{"metric": "event_activity_count", "threshold": 10}', '2026-12-01', '2027-01-31', 4),
  -- 紅鼻子歸在特殊類（規格 coins.md 寫面飾類；特殊類是規格外新增，暫定，規格另開 docs PR 更新）
  ('red-nose', '紅鼻子', 'special', 'goal', 200, '{"metric": "winter_activity_count", "threshold": 15}', null, null, 1),
  ('christmas-socks', '聖誕襪', 'sock', 'event', 250, '{"metric": "event_goal_met_count", "threshold": 10}', '2026-12-01', '2027-01-31', 2);
