-- 角色系統第一階段（#142，change 142-character-backend）：物品目錄、擁有、造型、荷包蛋餘額與流水、
-- 運動獎勵的發放紀錄（07-character/README.md 資料模型、coins.md CoinGrant）。
-- 前端只能讀自己的資料（NFR-COM-02）；所有寫入只經過本檔的資料庫函式，只給 service role 呼叫，
-- 價格、餘額與獎勵數量一律在這裡判定（NFR-SHOP-03、NFR-COIN-04）。

-- ---------- 物品目錄 ----------
-- id 用文字，與前端圖檔的鍵相同（design.md「物品 id 用文字」）。新增服飾只要新增資料（FR-SHOP-02）。

create table public.character_colors (
  id text primary key check (id ~ '^[a-z][a-z0-9-]*$'),
  name text not null,
  -- 彩虹等漸層色由前端依 id 繪製，hex 為 null
  hex text check (hex ~ '^#[0-9A-F]{6}$'),
  acquire text not null check (acquire in ('default', 'goal')),
  -- 荷包蛋價格；預設色不販售
  price integer check (price > 0),
  -- 免費獲得的條件 { metric, threshold }，目標款用；第一階段只用來顯示
  unlock_rule jsonb check (unlock_rule is null or jsonb_typeof(unlock_rule) = 'object'),
  sort_order smallint not null,
  status text not null default 'active' check (status in ('draft', 'active', 'archived')),
  check ((acquire = 'default') = (price is null)),
  check ((acquire = 'goal') = (unlock_rule is not null))
);

create table public.accessories (
  id text primary key check (id ~ '^[a-z][a-z0-9-]*$'),
  name text not null,
  category text not null check (category in ('face', 'hat', 'accessory')),
  acquire text not null check (acquire in ('basic', 'goal')),
  price integer not null check (price > 0),
  unlock_rule jsonb check (unlock_rule is null or jsonb_typeof(unlock_rule) = 'object'),
  sort_order smallint not null,
  status text not null default 'active' check (status in ('draft', 'active', 'archived')),
  check ((acquire = 'goal') = (unlock_rule is not null))
);

-- coins.md「道具取得方式與價格」（含 #189 的五花瓣與四種特殊顏色、介面名稱）
insert into public.character_colors (id, name, hex, acquire, price, unlock_rule, sort_order) values
  ('default', '草綠', '#D4F4B0', 'default', null, null, 1),
  ('sky', '天空藍', '#BFE3FC', 'goal', 300, '{"metric": "activity_count", "threshold": 10}', 2),
  ('peach', '蜜桃粉', '#FFD1DC', 'goal', 300, '{"metric": "goal_met_count", "threshold": 14}', 3),
  ('sun', '陽光黃', '#FFEFA3', 'goal', 300, '{"metric": "badge_count", "threshold": 10}', 4),
  ('lavender', '薰衣草', '#E3D6F8', 'goal', 300, '{"metric": "night_activity_count", "threshold": 10}', 5),
  ('rainbow', '彩虹', null, 'goal', 800, '{"metric": "goal_streak_days", "threshold": 30}', 6);

insert into public.accessories (id, name, category, acquire, price, unlock_rule, sort_order) values
  ('cap', '棒球帽', 'hat', 'basic', 90, null, 1),
  ('headband', '運動頭帶', 'hat', 'basic', 60, null, 2),
  ('beanie', '毛帽', 'hat', 'goal', 150, '{"metric": "winter_activity_count", "threshold": 5}', 3),
  ('straw-hat', '太陽帽', 'hat', 'goal', 200, '{"metric": "summer_activity_count", "threshold": 10}', 4),
  ('crown', '皇冠', 'hat', 'goal', 500, '{"metric": "badge_count", "threshold": 15}', 5),
  ('sprout', '小草', 'hat', 'basic', 60, null, 6),
  ('flower', '四花瓣', 'hat', 'basic', 90, null, 7),
  ('flower-five', '五花瓣', 'hat', 'goal', 200, '{"metric": "walk_count", "threshold": 20}', 8),
  ('round-glasses', '圓框眼鏡', 'face', 'basic', 90, null, 1),
  ('sunglasses', '墨鏡', 'face', 'basic', 120, null, 2),
  ('sport-glasses', '運動眼鏡', 'face', 'goal', 200, '{"metric": "run_count", "threshold": 10}', 3),
  ('heart-glasses', '愛心眼鏡', 'face', 'goal', 200, '{"metric": "week_streak", "threshold": 4}', 4),
  ('medal', '勳章', 'accessory', 'goal', 150, '{"metric": "goal_met_count", "threshold": 7}', 1),
  ('scarf', '圍巾', 'accessory', 'goal', 150, '{"metric": "night_activity_count", "threshold": 5}', 2),
  ('earmuffs', '耳罩', 'accessory', 'goal', 300, '{"metric": "activity_count", "threshold": 50}', 3);

-- ---------- 擁有與造型 ----------
-- 預設色（acquire = default）視為每個人都擁有，不寫進 user_colors。

create table public.user_colors (
  user_id uuid not null references auth.users (id) on delete cascade,
  color_id text not null references public.character_colors (id),
  source text not null check (source in ('purchase', 'unlock')),
  acquired_at timestamptz not null default now(),
  primary key (user_id, color_id)
);

create table public.user_accessories (
  user_id uuid not null references auth.users (id) on delete cascade,
  accessory_id text not null references public.accessories (id),
  source text not null check (source in ('purchase', 'unlock')),
  acquired_at timestamptz not null default now(),
  primary key (user_id, accessory_id)
);

-- 沒有這一列時為預設色、三類都不佩戴（FR-CHAR-06）
create table public.character_looks (
  user_id uuid primary key references auth.users (id) on delete cascade,
  color_id text not null references public.character_colors (id),
  face_id text references public.accessories (id),
  hat_id text references public.accessories (id),
  accessory_id text references public.accessories (id),
  updated_at timestamptz not null default now()
);

-- ---------- 餘額、流水與發放紀錄 ----------

-- 沒有這一列時兩種幣都是 0
create table public.wallets (
  user_id uuid primary key references auth.users (id) on delete cascade,
  coin_balance integer not null default 0 check (coin_balance >= 0),
  gem_balance integer not null default 0 check (gem_balance >= 0),
  updated_at timestamptz not null default now()
);

-- 只新增不修改（FR-SHOP-10、NFR-SHOP-01）
create table public.wallet_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  currency text not null check (currency in ('coin', 'gem')),
  delta integer not null check (delta <> 0),
  reason text not null check (reason in ('earn', 'gem_purchase', 'item_purchase', 'exchange', 'adjust')),
  -- CoinGrant id、物品 id 等
  ref_id text,
  balance_after integer not null check (balance_after >= 0),
  -- 購買請求的識別碼：同一個請求重送只處理一次（NFR-SHOP-02）
  request_id uuid unique,
  created_at timestamptz not null default now()
);

create index wallet_ledger_user_created_idx on public.wallet_ledger (user_id, created_at desc);

-- 每人、每天、每種獎勵只有一筆（NFR-COIN-01）
create table public.coin_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  local_date date not null,
  type text not null check (type in ('activity', 'daily_goal')),
  amount integer not null check (amount > 0),
  activity_id uuid references public.activities (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (user_id, local_date, type)
);

-- ---------- 前端權限：目錄可讀，其他只讀自己的 ----------

alter table public.character_colors enable row level security;
alter table public.accessories enable row level security;
alter table public.user_colors enable row level security;
alter table public.user_accessories enable row level security;
alter table public.character_looks enable row level security;
alter table public.wallets enable row level security;
alter table public.wallet_ledger enable row level security;
alter table public.coin_grants enable row level security;

revoke all on public.character_colors, public.accessories, public.user_colors, public.user_accessories,
  public.character_looks, public.wallets, public.wallet_ledger, public.coin_grants
  from anon, authenticated;

grant select on public.character_colors, public.accessories, public.user_colors, public.user_accessories,
  public.character_looks, public.wallets, public.wallet_ledger, public.coin_grants
  to authenticated;

create policy "character_colors: read listed" on public.character_colors
  for select to authenticated using (status <> 'draft');
create policy "accessories: read listed" on public.accessories
  for select to authenticated using (status <> 'draft');
create policy "user_colors: read own" on public.user_colors
  for select to authenticated using (user_id = (select auth.uid()));
create policy "user_accessories: read own" on public.user_accessories
  for select to authenticated using (user_id = (select auth.uid()));
create policy "character_looks: read own" on public.character_looks
  for select to authenticated using (user_id = (select auth.uid()));
create policy "wallets: read own" on public.wallets
  for select to authenticated using (user_id = (select auth.uid()));
create policy "wallet_ledger: read own" on public.wallet_ledger
  for select to authenticated using (user_id = (select auth.uid()));
create policy "coin_grants: read own" on public.coin_grants
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------- 儲存造型（FR-CHAR-05、06、14，NFR-CHAR-03） ----------
-- 每個欄位都要已擁有且類別相符；不符回 { error: 'item_not_owned' }，造型不變。
-- 同一使用者併發時 upsert 以最後一次為準，不會部分更新。

create function public.save_character_look(
  p_user_id uuid,
  p_color_id text,
  p_face_id text,
  p_hat_id text,
  p_accessory_id text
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

  if exists (
    select 1
    from (values ('face', p_face_id), ('hat', p_hat_id), ('accessory', p_accessory_id)) as wanted (category, id)
    where wanted.id is not null
      and not exists (
        select 1 from public.accessories a
        join public.user_accessories u on u.accessory_id = a.id and u.user_id = p_user_id
        where a.id = wanted.id and a.category = wanted.category
      )
  ) then
    return jsonb_build_object('error', 'item_not_owned');
  end if;

  insert into public.character_looks as l (user_id, color_id, face_id, hat_id, accessory_id, updated_at)
  values (p_user_id, p_color_id, p_face_id, p_hat_id, p_accessory_id, now())
  on conflict (user_id) do update
    set color_id = excluded.color_id, face_id = excluded.face_id, hat_id = excluded.hat_id,
      accessory_id = excluded.accessory_id, updated_at = excluded.updated_at
  returning * into saved;

  return jsonb_build_object(
    'colorId', saved.color_id,
    'faceId', saved.face_id,
    'hatId', saved.hat_id,
    'accessoryId', saved.accessory_id,
    'updatedAt', (extract(epoch from saved.updated_at) * 1000)::bigint
  );
end;
$$;

revoke all on function public.save_character_look(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.save_character_look(uuid, text, text, text, text) to service_role;

-- ---------- 錢包 ----------

-- 鎖住使用者的錢包（沒有就先建立），同一使用者的扣款與發放依序執行
create function internal.lock_wallet(p_user_id uuid)
returns public.wallets
language plpgsql
set search_path = ''
as $$
declare
  wallet public.wallets;
begin
  insert into public.wallets (user_id) values (p_user_id) on conflict (user_id) do nothing;
  select * into wallet from public.wallets w where w.user_id = p_user_id for update;
  return wallet;
end;
$$;

revoke all on function internal.lock_wallet(uuid) from public, anon, authenticated;
grant execute on function internal.lock_wallet(uuid) to service_role;

-- ---------- 購買（FR-SHOP-04..06、09、10，FR-COIN-10，NFR-SHOP-02、03） ----------
-- 回傳 { coinBalance, gemBalance } 或 { error, shortfall? }：
-- not_found（不存在、不在架上、預設色）、already_owned、insufficient_coins（附差額）。
-- 同一個 request_id 重送：回傳目前的餘額，不再扣款。

create function public.purchase_character_item(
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
begin
  if p_item_kind = 'accessory' then
    select a.price into item_price from public.accessories a where a.id = p_item_id and a.status = 'active';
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

  if item_price is null then
    return jsonb_build_object('error', 'not_found');
  end if;
  if is_owned then
    return jsonb_build_object('error', 'already_owned');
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

revoke all on function public.purchase_character_item(uuid, text, text, uuid) from public, anon, authenticated;
grant execute on function public.purchase_character_item(uuid, text, text, uuid) to service_role;

-- ---------- 運動獎勵（FR-COIN-01..05、22、23，NFR-COIN-01、02） ----------

-- 某一天生效中的每日目標（分鐘）；null 為未設定。
-- #188 合併後改讀 daily_goal_changes（tasks.md 5.3），在那之前用個人資料目前的每日目標。
create function internal.coin_daily_goal(p_user_id uuid, p_local_date date)
returns smallint
language sql
stable
set search_path = ''
as $$
  select p.daily_goal_minutes from public.profiles p where p.id = p_user_id;
$$;

revoke all on function internal.coin_daily_goal(uuid, date) from public, anon, authenticated;
grant execute on function internal.coin_daily_goal(uuid, date) to service_role;

-- 新增的紀錄第一次計算完成後呼叫（只在新增時，編修不呼叫）。
-- 回傳 { items: [{ type, amount }], isTooOld }：items 是這次真的發放的獎勵。
create function public.grant_activity_coins(p_user_id uuid, p_activity_id uuid)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  day date;
  today date;
  total_sec integer;
  goal smallint;
  wallet public.wallets;
  granted jsonb := '[]';
  reward record;
  grant_id uuid;
begin
  select a.local_date into day
  from public.activities a
  where a.id = p_activity_id and a.user_id = p_user_id and a.deleted_at is null;
  if not found then
    return jsonb_build_object('items', granted, 'isTooOld', false);
  end if;

  -- 最近 7 天（含今天），今天依使用者目前的時區（FR-COIN-04）
  select (now() at time zone p.timezone)::date into today from public.profiles p where p.id = p_user_id;
  if day < today - 6 then
    return jsonb_build_object('items', granted, 'isTooOld', true);
  end if;
  -- 未來日期的紀錄不在最近 7 天內，不給，也不能先領走那天的獎勵
  if day > today then
    return jsonb_build_object('items', granted, 'isTooOld', false);
  end if;

  -- 鎖住錢包：同一使用者同時新增多筆紀錄時依序判斷
  wallet := internal.lock_wallet(p_user_id);

  select coalesce(sum(a.moving_sec), 0) into total_sec
  from public.activities a
  where a.user_id = p_user_id and a.local_date = day
    and not a.hidden and a.deleted_at is null and a.status <> 'recording';

  goal := internal.coin_daily_goal(p_user_id, day);

  for reward in
    select r.type, r.amount
    from (values ('activity', 10, 600), ('daily_goal', 5, 600 + coalesce(goal, 0) * 60)) as r (type, amount, need_sec)
    where total_sec >= r.need_sec and (r.type = 'activity' or goal is not null)
  loop
    insert into public.coin_grants (user_id, local_date, type, amount, activity_id)
    values (p_user_id, day, reward.type, reward.amount, p_activity_id)
    on conflict (user_id, local_date, type) do nothing
    returning id into grant_id;

    if grant_id is not null then
      update public.wallets w
      set coin_balance = w.coin_balance + reward.amount, updated_at = now()
      where w.user_id = p_user_id
      returning * into wallet;

      insert into public.wallet_ledger (user_id, currency, delta, reason, ref_id, balance_after)
      values (p_user_id, 'coin', reward.amount, 'earn', grant_id::text, wallet.coin_balance);

      granted := granted || jsonb_build_object('type', reward.type, 'amount', reward.amount);
    end if;
    grant_id := null;
  end loop;

  return jsonb_build_object('items', granted, 'isTooOld', false);
end;
$$;

revoke all on function public.grant_activity_coins(uuid, uuid) from public, anon, authenticated;
grant execute on function public.grant_activity_coins(uuid, uuid) to service_role;

-- ---------- 目標款的進度（coins.md「條件的定義」；第一階段只顯示，不自動發放） ----------
-- 只算新增時 localDate 在最近 7 天內（含當天）、目前沒有隱藏也沒有刪除的紀錄（FR-COIN-16）。
-- 連續運動週數依個人資料目前的每週目標天數判斷（FR-TRD-06 的切法），本週還沒達成不算中斷。
-- 回傳 { metric: 目前數值 }。
create function internal.character_progress(p_user_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with profile as (
    select (now() at time zone p.timezone)::date as today, p.weekly_goal_count
    from public.profiles p
    where p.id = p_user_id
  ),
  counted as (
    select a.type, a.local_date, (a.started_at at time zone a.timezone) as local_start
    from public.activities a
    where a.user_id = p_user_id
      and not a.hidden
      and a.deleted_at is null
      and a.status <> 'recording'
      and a.local_date between (a.created_at at time zone a.timezone)::date - 6
        and (a.created_at at time zone a.timezone)::date
  ),
  goal_days as (
    select g.local_date,
      g.local_date - (row_number() over (order by g.local_date))::integer as island
    from public.coin_grants g
    where g.user_id = p_user_id and g.type = 'daily_goal'
  ),
  goal_streak as (
    select count(*) as days, max(local_date) as last_day
    from goal_days
    group by island
    order by max(local_date) desc
    limit 1
  ),
  met_weeks as (
    select date_trunc('week', c.local_date)::date as week
    from counted c
    group by 1
    having count(distinct c.local_date) >= (select weekly_goal_count from profile)
  ),
  week_islands as (
    select week, week - (row_number() over (order by week))::integer * 7 as island
    from met_weeks
  ),
  week_streak as (
    select count(*) as weeks, max(week) as last_week
    from week_islands
    group by island
    order by max(week) desc
    limit 1
  )
  select jsonb_build_object(
    'activity_count', (select count(*) from counted),
    'walk_count', (select count(*) from counted where type = 'walk'),
    'run_count', (select count(*) from counted where type = 'run'),
    'winter_activity_count',
      (select count(*) from counted where extract(month from local_date) in (11, 12, 1)),
    'summer_activity_count',
      (select count(*) from counted where extract(month from local_date) in (6, 7, 8)),
    'night_activity_count',
      (select count(*) from counted
        where extract(hour from local_start) >= 19 or extract(hour from local_start) < 5),
    'goal_met_count', (select count(*) from goal_days),
    -- 今天或昨天還有目標獎勵才算連續中
    'goal_streak_days', coalesce((
      select s.days from goal_streak s, profile p where s.last_day >= p.today - 1
    ), 0),
    'badge_count', (
      select count(*) from public.user_badges b
      where b.user_id = p_user_id and b.granted_at is not null and b.revoked_at is null
    ),
    -- 本週還沒達成不算中斷：最後達成的是本週或上週才算連續中
    'week_streak', coalesce((
      select s.weeks from week_streak s, profile p
      where s.last_week >= date_trunc('week', p.today)::date - 7
    ), 0)
  );
$$;

revoke all on function internal.character_progress(uuid) from public, anon, authenticated;
grant execute on function internal.character_progress(uuid) to service_role;

-- 前端呼叫：只回傳登入者自己的進度。authenticated 讀不到 internal，所以用 security definer 代為呼叫
create function public.get_character_progress()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when (select auth.uid()) is null then '{}'::jsonb
    else internal.character_progress((select auth.uid())) end;
$$;

revoke all on function public.get_character_progress() from public, anon;
grant execute on function public.get_character_progress() to authenticated, service_role;
