-- 每週目標獎勵（07-character/coins.md FR-COIN-28、29；236-weekly-goal-reward design.md）。
-- 新增的紀錄第一次計算完成時，除了運動獎勵與目標獎勵，再判斷這筆紀錄的 localDate 所在的那一週
-- （週一至週日）：有運動的天數達到那一週生效中的每週目標，而且那一週還沒發過時，發 10 個荷包蛋。
-- 不受運動獎勵與目標獎勵每天 15 個的上限限制。之後的編修、隱藏、刪除與修改每週目標都不補發也不收回。

-- ---------- 發放紀錄多一種 weekly_goal ----------
-- 每週目標獎勵的 local_date 存那一週的週一，沿用 (user_id, local_date, type) 唯一鍵，所以每週最多一筆（NFR-COIN-01）。
-- 原本的檢查寫在建表的欄位上，名稱是資料庫自動取的；不加 if exists，名稱不對就讓 migration 失敗，不留下舊的檢查。
alter table public.coin_grants drop constraint coin_grants_type_check;
alter table public.coin_grants
  add constraint coin_grants_type_check check (type in ('activity', 'daily_goal', 'weekly_goal'));

-- ---------- 那一週生效中的每週目標（FR-PROF-07） ----------
-- effective_week_start 不晚於那一週週一的最後一筆，沒有變更紀錄時為預設的 1 天，規則同趨勢的持續運動週數。
-- 不讀 profiles.weekly_goal_count：那是最後一次儲存的值，第一次之後的修改要到下週一才生效（AC-COIN-53）。
create function internal.coin_weekly_goal(p_user_id uuid, p_week_start date)
returns smallint
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (
      select w.weekly_goal_count
      from public.weekly_goal_changes w
      where w.user_id = p_user_id and w.effective_week_start <= p_week_start
      order by w.effective_week_start desc
      limit 1
    ),
    1
  )::smallint;
$$;

revoke all on function internal.coin_weekly_goal(uuid, date) from public, anon, authenticated;
grant execute on function internal.coin_weekly_goal(uuid, date) to service_role;

-- ---------- 新增紀錄時判斷三種獎勵 ----------
-- 簽名、回傳格式不變，create or replace 保留原本的權限（只給 service_role）。
-- 三種獎勵共用前面的排除條件與同一個錢包鎖，在同一個交易寫入；items 依序是運動獎勵、目標獎勵、每週目標獎勵。
create or replace function public.grant_activity_coins(p_user_id uuid, p_activity_id uuid)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  day date;
  today date;
  week_start date;
  total_sec integer;
  goal smallint;
  week_days integer;
  week_goal smallint;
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

  -- 那一週有運動的天數：同一天多筆只算一天，與每日目標無關；只算新增時 localDate 在 7 天內的紀錄，
  -- 條件同目標款的進度（FR-COIN-29）。這筆一定算在內，超過 7 天的紀錄在前面就排除了
  week_start := date_trunc('week', day)::date;
  select count(distinct a.local_date) into week_days
  from public.activities a
  where a.user_id = p_user_id
    and a.local_date between week_start and week_start + 6
    and not a.hidden and a.deleted_at is null and a.status <> 'recording'
    and a.local_date between (a.created_at at time zone a.timezone)::date - 6
      and (a.created_at at time zone a.timezone)::date;

  week_goal := internal.coin_weekly_goal(p_user_id, week_start);

  for reward in
    select r.type, r.amount, r.grant_date
    from (
      values
        (1, 'activity', 10, day, total_sec >= 600),
        (2, 'daily_goal', 5, day, goal is not null and total_sec >= 600 + goal * 60),
        (3, 'weekly_goal', 10, week_start, week_days >= week_goal)
    ) as r (seq, type, amount, grant_date, is_earned)
    where r.is_earned
    order by r.seq
  loop
    insert into public.coin_grants (user_id, local_date, type, amount, activity_id)
    values (p_user_id, reward.grant_date, reward.type, reward.amount, p_activity_id)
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
