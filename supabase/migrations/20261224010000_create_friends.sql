-- 好友系統後端（#228；規格 docs/specs/09-friend/friend.md，PR #223；前端介面 src/features/friend/api.ts）。
-- 所有數值與規則照規格，沒寫死的標「暫定」。使用者只透過下面的函式存取：資料表開啟 RLS 且不給任何政策，
-- 函式以 security definer 執行並用 auth.uid() 限定「只能操作自己的資料、只能看到好友規則允許的欄位」。
-- 造型與服裝數量讀角色系統（#142）的 character_looks、user_accessories，所以 migration 要排在角色系統之後。

-- ───────────────────────── 上線狀態與通知類型 ─────────────────────────

-- 最後上線時間：只用來換算成區間（FR-FRND-09），不會回傳確切時間
alter table public.profiles add column last_seen_at timestamptz;

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'idle_check', 'auto_ended', 'workout_reminder', 'weekly_goal', 'weekly_summary',
  'personal_record', 'ramp_up', 'badge_earned', 'account_security', 'friend_nudge'
));

-- ───────────────────────── 資料表 ─────────────────────────

-- 好友關係：雙方各一列，備註與最愛是各自的（只有自己看得到）
create table public.friendships (
  user_id uuid not null references auth.users (id) on delete cascade,
  friend_id uuid not null references auth.users (id) on delete cascade,
  -- 去前後空白後 1–20 字（以字元計）；沒有備註是 null
  remark text check (remark is null or char_length(remark) between 1 and 20),
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);

create index friendships_friend_idx on public.friendships (friend_id);
alter table public.friendships enable row level security;
revoke all on public.friendships from anon, authenticated;

-- 黑名單：加入時一併移除好友，備註跟著帶過來
create table public.friend_blocks (
  user_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  remark text check (remark is null or char_length(remark) between 1 and 20),
  created_at timestamptz not null default now(),
  primary key (user_id, blocked_id),
  check (user_id <> blocked_id)
);

create index friend_blocks_blocked_idx on public.friend_blocks (blocked_id);
alter table public.friend_blocks enable row level security;
revoke all on public.friend_blocks from anon, authenticated;

-- 個人狀態：別人看到的我（展示的運動類型、背景時段、徽章展示、各項目顯示與順序）
create table public.friend_display_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  activity_type text not null check (activity_type in ('walk', 'run', 'ride')),
  period text not null default 'day' check (period in ('day', 'dusk', 'night')),
  -- 徽章展示：最多 5 枚，依選取順序；寫入時驗證都是自己已取得的徽章
  showcase_badge_ids uuid[] not null default '{}' check (cardinality(showcase_badge_ids) <= 5),
  -- [{ key, visible }]，5 個項目不重複
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) = 5)
);

alter table public.friend_display_settings enable row level security;
revoke all on public.friend_display_settings from anon, authenticated;

-- 催運動：一天一次（以發送者的當地日期為準，暫定），delivered_at 為 null 表示提示小窗還沒顯示
create table public.friend_nudges (
  id uuid primary key default gen_random_uuid(),
  from_user_id uuid not null references auth.users (id) on delete cascade,
  to_user_id uuid not null references auth.users (id) on delete cascade,
  local_date date not null,
  created_at timestamptz not null default now(),
  delivered_at timestamptz,
  unique (from_user_id, to_user_id, local_date),
  check (from_user_id <> to_user_id)
);

create index friend_nudges_inbox_idx on public.friend_nudges (to_user_id) where delivered_at is null;
alter table public.friend_nudges enable row level security;
revoke all on public.friend_nudges from anon, authenticated;

-- 邀請碼：只給函式存取，放 internal。一人同時只有一組；有效 30 分鐘，用過或關閉就失效。
-- 碼只有 30 分鐘壽命且要能讓本人再看到，所以存明文；防暴力猜碼靠下面的錯誤次數限制。
create table internal.friend_invites (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text not null unique check (code ~ '^[A-HJKMNP-Z2-9]{8}$'),
  expires_at timestamptz not null,
  closed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 輸入錯誤邀請碼的紀錄：10 分鐘內最多錯 5 次，第 6 次起暫時不能再試（暫定）
create table internal.friend_invite_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  attempted_at timestamptz not null default now()
);

create index friend_invite_attempts_user_idx on internal.friend_invite_attempts (user_id, attempted_at);

-- internal 不在 API 開放的 schema，前端本來就讀不到；仍開啟 RLS（不給政策）多一層保護，函式是 security definer 不受影響
alter table internal.friend_invites enable row level security;
alter table internal.friend_invite_attempts enable row level security;

-- ───────────────────────── 內部輔助函式 ─────────────────────────

create function internal.friend_default_items() returns jsonb
language sql immutable set search_path = ''
as $$
  select '[{"key":"character","visible":true},{"key":"outfits","visible":true},{"key":"badges","visible":true},{"key":"badgeShowcase","visible":true},{"key":"activeDays","visible":true}]'::jsonb
$$;

-- 造型（角色系統 #142 的 character_looks）：沒存過造型時是預設色、三類都不佩戴（FR-CHAR-06）
create function internal.friend_look(p_user_id uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'colorId', coalesce(l.color_id, 'default'),
    'faceId', l.face_id,
    'hatId', l.hat_id,
    'accessoryId', l.accessory_id
  )
  from (select 1) as one
  left join public.character_looks l on l.user_id = p_user_id
$$;

-- 服裝數量（暫定）：這個人擁有的服飾（配件）件數，不含顏色
create function internal.friend_outfit_count(p_user_id uuid) returns integer
language sql stable security definer set search_path = ''
as $$
  select count(*)::integer from public.user_accessories where user_id = p_user_id
$$;

-- 這個人現在擁有的徽章數（已取得、沒被撤銷）
create function internal.friend_badge_count(p_user_id uuid) returns integer
language sql stable security definer set search_path = ''
as $$
  select count(*)::integer from public.user_badges
  where user_id = p_user_id and granted_at is not null and revoked_at is null
$$;

-- 累積運動日（FR-FRND-10）：所選類型、未隱藏也未刪除的紀錄的不重複日期數
create function internal.friend_active_days(p_user_id uuid, p_type text) returns integer
language sql stable security definer set search_path = ''
as $$
  select count(distinct local_date)::integer from public.activities
  where user_id = p_user_id and type = p_type and hidden = false and deleted_at is null
    and status <> 'recording'
$$;

-- 上線區間（FR-FRND-09）：依「看的人」的時區換算日曆日；今天、往前 3 天內、更久、從沒上線
create function internal.friend_last_seen_bucket(p_last_seen timestamptz, p_timezone text) returns text
language sql stable set search_path = ''
as $$
  select case
    when p_last_seen is null then 'never'
    when (p_last_seen at time zone p_timezone)::date = (now() at time zone p_timezone)::date then 'today'
    when (now() at time zone p_timezone)::date - (p_last_seen at time zone p_timezone)::date <= 3 then 'within3days'
    else 'longAgo'
  end
$$;

-- 別人看到的好友卡片。隱藏的展示項目對應的欄位不出現（NFR-FRND-01），不是只靠前端藏。
create function internal.friend_card(p_viewer uuid, p_target uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_name text;
  v_last_seen timestamptz;
  v_viewer_tz text;
  v_type text;
  v_period text;
  v_items jsonb;
  v_showcase uuid[];
  v_visible text[];
  v_remark text;
  v_favorite boolean;
  v_card jsonb;
begin
  select nickname, last_seen_at into v_name, v_last_seen from public.profiles where id = p_target;
  select timezone into v_viewer_tz from public.profiles where id = p_viewer;
  select activity_type, period, items, showcase_badge_ids
  into v_type, v_period, v_items, v_showcase
  from public.friend_display_settings where user_id = p_target;
  if not found then
    select default_activity_type into v_type from public.profiles where id = p_target;
    v_period := 'day';
    v_items := internal.friend_default_items();
    v_showcase := '{}';
  end if;
  select remark, is_favorite into v_remark, v_favorite
  from public.friendships where user_id = p_viewer and friend_id = p_target;

  select coalesce(array_agg(item ->> 'key' order by ord), '{}')
  into v_visible
  from jsonb_array_elements(v_items) with ordinality as t(item, ord)
  where (item ->> 'visible')::boolean;

  v_card := jsonb_build_object(
    'id', p_target,
    'name', v_name,
    'remark', v_remark,
    'look', internal.friend_look(p_target),
    'activityType', v_type,
    'period', v_period,
    'items', to_jsonb(v_visible),
    'lastSeen', internal.friend_last_seen_bucket(v_last_seen, v_viewer_tz),
    'isFavorite', coalesce(v_favorite, false),
    'isNudgedToday', exists (
      select 1 from public.friend_nudges
      where from_user_id = p_viewer and to_user_id = p_target
        and local_date = (now() at time zone v_viewer_tz)::date
    )
  );
  if 'outfits' = any (v_visible) then
    v_card := v_card || jsonb_build_object('outfitCount', internal.friend_outfit_count(p_target));
  end if;
  if 'badges' = any (v_visible) then
    v_card := v_card || jsonb_build_object('badgeCount', internal.friend_badge_count(p_target));
  end if;
  if 'badgeShowcase' = any (v_visible) then
    -- 只放現在還擁有的徽章，保持選取順序
    v_card := v_card || jsonb_build_object('showcaseBadgeIds', coalesce((
      select jsonb_agg(s.badge_id order by s.ord)
      from unnest(v_showcase) with ordinality as s(badge_id, ord)
      join public.user_badges ub on ub.badge_id = s.badge_id and ub.user_id = p_target
      where ub.granted_at is not null and ub.revoked_at is null
    ), '[]'::jsonb));
  end if;
  if 'activeDays' = any (v_visible) then
    v_card := v_card || jsonb_build_object('activeDays', internal.friend_active_days(p_target, v_type));
  end if;
  return v_card;
end;
$$;

-- ───────────────────────── 對外函式（authenticated） ─────────────────────────

-- 登入後定期呼叫：更新最後上線時間（5 分鐘內不重複寫）
create function public.touch_last_seen() returns void
language sql security definer set search_path = ''
as $$
  update public.profiles set last_seen_at = now()
  where id = auth.uid() and (last_seen_at is null or last_seen_at < now() - interval '5 minutes')
$$;

create function public.friend_list() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(internal.friend_card(auth.uid(), f.friend_id) order by f.created_at, f.friend_id), '[]'::jsonb)
  from public.friendships f where f.user_id = auth.uid()
$$;

create function public.friend_blocked_list() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', b.blocked_id, 'name', p.nickname, 'remark', b.remark,
    'look', internal.friend_look(b.blocked_id)
  ) order by b.created_at desc, b.blocked_id), '[]'::jsonb)
  from public.friend_blocks b join public.profiles p on p.id = b.blocked_id
  where b.user_id = auth.uid()
$$;

-- 目前還有效的邀請碼；沒有或已過期、已用過、已關閉是 null
create function public.friend_invite_get() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('code', code, 'expiresAt', (extract(epoch from expires_at) * 1000)::bigint)
  from internal.friend_invites
  where user_id = auth.uid() and closed_at is null and expires_at > now()
$$;

-- 產生新碼，舊碼立刻失效（FR-FRND-01）
create function public.friend_invite_create() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_chars constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_code text;
  v_expires timestamptz := now() + interval '30 minutes';
  v_try integer := 0;
begin
  loop
    v_code := (
      select string_agg(substr(v_chars, 1 + floor(random() * length(v_chars))::integer, 1), '')
      from generate_series(1, 8)
    );
    begin
      insert into internal.friend_invites (user_id, code, expires_at)
      values (auth.uid(), v_code, v_expires)
      on conflict (user_id) do update
      set code = excluded.code, expires_at = excluded.expires_at, closed_at = null, created_at = now();
      exit;
    exception when unique_violation then
      -- 碰到別人正在用的同一組碼，換一組
      v_try := v_try + 1;
      if v_try >= 10 then
        raise exception 'unknown' using errcode = 'P0500';
      end if;
    end;
  end loop;
  return jsonb_build_object('code', v_code, 'expiresAt', (extract(epoch from v_expires) * 1000)::bigint);
end;
$$;

-- 提前關閉目前的邀請碼，之後輸入一律是「無效或已過期」
create function public.friend_invite_close() returns void
language sql security definer set search_path = ''
as $$
  update internal.friend_invites set closed_at = now()
  where user_id = auth.uid() and closed_at is null
$$;

-- 輸入對方的碼就直接成為好友（FR-FRND-02）。失敗不丟例外而是回傳原因：
-- 例外會連同「錯誤次數」的紀錄一起回滾，這樣就擋不住暴力猜碼。
-- 回傳 { ok: true, friend } 或 { ok: false, reason }；reason：
-- invalid | self | already_friend | blocked_by_me | full | rate_limited
create function public.friend_invite_redeem(p_code text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_owner uuid;
  v_code text := upper(btrim(coalesce(p_code, '')));
begin
  if (
    select count(*) from internal.friend_invite_attempts
    where user_id = v_me and attempted_at > now() - interval '10 minutes'
  ) >= 5 then
    return jsonb_build_object('ok', false, 'reason', 'rate_limited');
  end if;

  select user_id into v_owner from internal.friend_invites
  where code = v_code and closed_at is null and expires_at > now();
  -- 對方把我封鎖時，一律當成無效，不洩漏他的狀態
  if v_owner is null or exists (
    select 1 from public.friend_blocks where user_id = v_owner and blocked_id = v_me
  ) then
    insert into internal.friend_invite_attempts (user_id) values (v_me);
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;

  if v_owner = v_me then
    return jsonb_build_object('ok', false, 'reason', 'self');
  end if;
  if exists (select 1 from public.friend_blocks where user_id = v_me and blocked_id = v_owner) then
    return jsonb_build_object('ok', false, 'reason', 'blocked_by_me');
  end if;
  if exists (select 1 from public.friendships where user_id = v_me and friend_id = v_owner) then
    return jsonb_build_object('ok', false, 'reason', 'already_friend');
  end if;
  -- 雙方各自最多 50 位（暫定）
  if (select count(*) from public.friendships where user_id = v_me) >= 50
     or (select count(*) from public.friendships where user_id = v_owner) >= 50 then
    return jsonb_build_object('ok', false, 'reason', 'full');
  end if;

  insert into public.friendships (user_id, friend_id) values (v_me, v_owner), (v_owner, v_me);
  -- 碼只能用一次
  update internal.friend_invites set closed_at = now() where user_id = v_owner;
  return jsonb_build_object('ok', true, 'friend', internal.friend_card(v_me, v_owner));
end;
$$;

create function public.friend_remove(p_friend_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.friendships where user_id = auth.uid() and friend_id = p_friend_id) then
    raise exception 'not_found' using errcode = 'P0404';
  end if;
  delete from public.friendships
  where (user_id = auth.uid() and friend_id = p_friend_id)
     or (user_id = p_friend_id and friend_id = auth.uid());
end;
$$;

-- 加入黑名單，同時移除好友（FR-FRND-13）；備註跟著帶過去
create function public.friend_block(p_friend_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_remark text;
begin
  select remark into v_remark from public.friendships where user_id = auth.uid() and friend_id = p_friend_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0404';
  end if;
  insert into public.friend_blocks (user_id, blocked_id, remark) values (auth.uid(), p_friend_id, v_remark)
  on conflict do nothing;
  delete from public.friendships
  where (user_id = auth.uid() and friend_id = p_friend_id)
     or (user_id = p_friend_id and friend_id = auth.uid());
end;
$$;

create function public.friend_unblock(p_user_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.friend_blocks where user_id = auth.uid() and blocked_id = p_user_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0404';
  end if;
end;
$$;

-- 空字串代表刪除備註（FR-FRND-11）；好友或黑名單裡的人都能設
create function public.friend_set_remark(p_user_id uuid, p_remark text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_remark text := nullif(btrim(coalesce(p_remark, '')), '');
begin
  if v_remark is not null and char_length(v_remark) > 20 then
    raise exception 'invalid_request' using errcode = '22023';
  end if;
  update public.friendships set remark = v_remark where user_id = auth.uid() and friend_id = p_user_id;
  if found then
    return;
  end if;
  update public.friend_blocks set remark = v_remark where user_id = auth.uid() and blocked_id = p_user_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0404';
  end if;
end;
$$;

create function public.friend_set_favorite(p_friend_id uuid, p_is_favorite boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.friendships set is_favorite = p_is_favorite
  where user_id = auth.uid() and friend_id = p_friend_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0404';
  end if;
end;
$$;

-- 催運動（FR-FRND-19..21）：一天最多一次（以我的當地日期，暫定）。
-- 對方已封鎖我、今天已運動或關了這類通知時，不發通知，但對我一律回 sent，不洩漏對方的狀態。
create function public.friend_nudge(p_friend_id uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_my_tz text;
  v_their_tz text;
  v_today date;
  v_nudge_id uuid;
  v_label text;
  v_is_suppressed boolean;
begin
  if not exists (select 1 from public.friendships where user_id = v_me and friend_id = p_friend_id) then
    raise exception 'not_found' using errcode = 'P0404';
  end if;
  select timezone into v_my_tz from public.profiles where id = v_me;
  v_today := (now() at time zone v_my_tz)::date;

  insert into public.friend_nudges (from_user_id, to_user_id, local_date)
  values (v_me, p_friend_id, v_today)
  on conflict (from_user_id, to_user_id, local_date) do nothing
  returning id into v_nudge_id;
  if v_nudge_id is null then
    return 'already_nudged';
  end if;

  select timezone into v_their_tz from public.profiles where id = p_friend_id;
  v_is_suppressed :=
    exists (select 1 from public.friend_blocks where user_id = p_friend_id and blocked_id = v_me)
    or exists (
      select 1 from public.activities
      where user_id = p_friend_id and deleted_at is null and status <> 'recording'
        and local_date = (now() at time zone v_their_tz)::date
    )
    or exists (
      select 1 from public.notification_prefs
      where user_id = p_friend_id and type_prefs -> 'friend_nudge' ->> 'enabled' = 'false'
    );
  if v_is_suppressed then
    update public.friend_nudges set delivered_at = now() where id = v_nudge_id;
    return 'sent';
  end if;

  -- 通知文案用對方替我取的備註，沒有就用我的暱稱（「好友名」提醒你去運動！）
  select coalesce(
    (select remark from public.friendships where user_id = p_friend_id and friend_id = v_me),
    (select nickname from public.profiles where id = v_me)
  ) into v_label;
  insert into public.notifications (user_id, type, channels, title, body, link)
  values (p_friend_id, 'friend_nudge', array['in_app'], '好友提醒', v_label || '提醒你去運動！', '/friends');
  return 'sent';
end;
$$;

-- 取走還沒顯示的提醒（提示小窗用），取走就標成已顯示
create function public.friend_incoming_nudges_take() returns jsonb
language sql security definer set search_path = ''
as $$
  with taken as (
    update public.friend_nudges set delivered_at = now()
    where to_user_id = auth.uid() and delivered_at is null
    returning id, from_user_id, created_at
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', t.id,
    'fromName', coalesce(
      (select remark from public.friendships where user_id = auth.uid() and friend_id = t.from_user_id),
      (select nickname from public.profiles where id = t.from_user_id)
    ),
    'fromLook', internal.friend_look(t.from_user_id)
  ) order by t.created_at), '[]'::jsonb)
  from taken t
$$;

create function public.friend_display_get() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_row public.friend_display_settings;
begin
  select * into v_row from public.friend_display_settings where user_id = auth.uid();
  if not found then
    return jsonb_build_object(
      'activityType', (select default_activity_type from public.profiles where id = auth.uid()),
      'period', 'day',
      'showcaseBadgeIds', '[]'::jsonb,
      'items', internal.friend_default_items()
    );
  end if;
  return jsonb_build_object(
    'activityType', v_row.activity_type,
    'period', v_row.period,
    'showcaseBadgeIds', to_jsonb(v_row.showcase_badge_ids),
    'items', v_row.items
  );
end;
$$;

-- 儲存展示設定（FR-FRND-15..18）：項目齊全且不重複、徽章展示最多 5 枚且都是自己已取得的
create function public.friend_display_save(p_display jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_type text := p_display ->> 'activityType';
  v_period text := coalesce(p_display ->> 'period', 'day');
  v_items jsonb := p_display -> 'items';
  v_showcase uuid[];
begin
  if v_type is null or v_type not in ('walk', 'run', 'ride') or v_period not in ('day', 'dusk', 'night') then
    raise exception 'invalid_request' using errcode = '22023';
  end if;
  if jsonb_typeof(v_items) is distinct from 'array' or jsonb_array_length(v_items) <> 5 then
    raise exception 'invalid_request' using errcode = '22023';
  end if;
  if (
    select count(distinct item ->> 'key') from jsonb_array_elements(v_items) item
    where item ->> 'key' in ('character', 'outfits', 'badges', 'badgeShowcase', 'activeDays')
      and jsonb_typeof(item -> 'visible') = 'boolean'
  ) <> 5 then
    raise exception 'invalid_request' using errcode = '22023';
  end if;

  begin
    select coalesce(array_agg(value::uuid order by ord), '{}')
    into v_showcase
    from jsonb_array_elements_text(coalesce(p_display -> 'showcaseBadgeIds', '[]'::jsonb)) with ordinality as t(value, ord);
  exception when invalid_text_representation or invalid_parameter_value then
    raise exception 'invalid_request' using errcode = '22023';
  end;
  if cardinality(v_showcase) > 5 or (select count(distinct b) from unnest(v_showcase) b) <> cardinality(v_showcase) then
    raise exception 'invalid_request' using errcode = '22023';
  end if;
  if (
    select count(*) from public.user_badges
    where user_id = auth.uid() and badge_id = any (v_showcase)
      and granted_at is not null and revoked_at is null
  ) <> cardinality(v_showcase) then
    raise exception 'invalid_request' using errcode = '22023';
  end if;

  insert into public.friend_display_settings (user_id, activity_type, period, showcase_badge_ids, items)
  values (auth.uid(), v_type, v_period, v_showcase, v_items)
  on conflict (user_id) do update
  set activity_type = excluded.activity_type, period = excluded.period,
      showcase_badge_ids = excluded.showcase_badge_ids, items = excluded.items;
  return public.friend_display_get();
end;
$$;

-- 好友看到的自己的數值，編輯個人狀態時預覽用
create function public.friend_my_stats() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'outfitCount', internal.friend_outfit_count(auth.uid()),
    'badgeCount', internal.friend_badge_count(auth.uid()),
    'activeDays', jsonb_build_object(
      'walk', internal.friend_active_days(auth.uid(), 'walk'),
      'run', internal.friend_active_days(auth.uid(), 'run'),
      'ride', internal.friend_active_days(auth.uid(), 'ride')
    )
  )
$$;

-- ───────────────────────── 執行權限 ─────────────────────────
-- Supabase 預設會把新函式的執行權限給 anon，這裡全部收回，只留給登入的使用者。
-- internal 的輔助函式只給函式內部呼叫（security definer 以擁有者身分執行），不給任何前端角色。

revoke all on function internal.friend_default_items() from public, anon, authenticated;
revoke all on function internal.friend_look(uuid) from public, anon, authenticated;
revoke all on function internal.friend_outfit_count(uuid) from public, anon, authenticated;
revoke all on function internal.friend_badge_count(uuid) from public, anon, authenticated;
revoke all on function internal.friend_active_days(uuid, text) from public, anon, authenticated;
revoke all on function internal.friend_last_seen_bucket(timestamptz, text) from public, anon, authenticated;
revoke all on function internal.friend_card(uuid, uuid) from public, anon, authenticated;

revoke all on function public.touch_last_seen() from public, anon;
revoke all on function public.friend_list() from public, anon;
revoke all on function public.friend_blocked_list() from public, anon;
revoke all on function public.friend_invite_get() from public, anon;
revoke all on function public.friend_invite_create() from public, anon;
revoke all on function public.friend_invite_close() from public, anon;
revoke all on function public.friend_invite_redeem(text) from public, anon;
revoke all on function public.friend_remove(uuid) from public, anon;
revoke all on function public.friend_block(uuid) from public, anon;
revoke all on function public.friend_unblock(uuid) from public, anon;
revoke all on function public.friend_set_remark(uuid, text) from public, anon;
revoke all on function public.friend_set_favorite(uuid, boolean) from public, anon;
revoke all on function public.friend_nudge(uuid) from public, anon;
revoke all on function public.friend_incoming_nudges_take() from public, anon;
revoke all on function public.friend_display_get() from public, anon;
revoke all on function public.friend_display_save(jsonb) from public, anon;
revoke all on function public.friend_my_stats() from public, anon;

grant execute on function public.touch_last_seen() to authenticated, service_role;
grant execute on function public.friend_list() to authenticated, service_role;
grant execute on function public.friend_blocked_list() to authenticated, service_role;
grant execute on function public.friend_invite_get() to authenticated, service_role;
grant execute on function public.friend_invite_create() to authenticated, service_role;
grant execute on function public.friend_invite_close() to authenticated, service_role;
grant execute on function public.friend_invite_redeem(text) to authenticated, service_role;
grant execute on function public.friend_remove(uuid) to authenticated, service_role;
grant execute on function public.friend_block(uuid) to authenticated, service_role;
grant execute on function public.friend_unblock(uuid) to authenticated, service_role;
grant execute on function public.friend_set_remark(uuid, text) to authenticated, service_role;
grant execute on function public.friend_set_favorite(uuid, boolean) to authenticated, service_role;
grant execute on function public.friend_nudge(uuid) to authenticated, service_role;
grant execute on function public.friend_incoming_nudges_take() to authenticated, service_role;
grant execute on function public.friend_display_get() to authenticated, service_role;
grant execute on function public.friend_display_save(jsonb) to authenticated, service_role;
grant execute on function public.friend_my_stats() to authenticated, service_role;
