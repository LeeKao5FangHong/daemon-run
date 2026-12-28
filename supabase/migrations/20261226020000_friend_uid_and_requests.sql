-- 好友 UID 與好友邀請（加好友改版）：
--   * 每人一組固定的 UID（9 碼數字，不會重複、永遠有效、可重複使用，不能更換），給別人輸入、貼上或掃 QR code
--   * 輸入 UID 後先預覽對方，確認後送出邀請，對方在好友頁同意才成為雙向好友
-- 原本的限時邀請碼（friend_invite_*）暫時保留不動，畫面不再使用，之後另外清理。
-- 好友人數上限、封鎖規則、輸入錯誤限次都沿用原本的做法。

-- ───────────────────────── 通知類型 ─────────────────────────

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'idle_check', 'auto_ended', 'workout_reminder', 'weekly_goal', 'weekly_summary',
  'personal_record', 'ramp_up', 'badge_earned', 'account_security', 'friend_nudge', 'friend_request'
));

-- ───────────────────────── 資料表 ─────────────────────────

alter table public.profiles
  add column friend_uid text unique check (friend_uid ~ '^[0-9]{9}$');

-- UID 一旦產生就不能再改（永遠有效）
create function internal.friend_uid_immutable() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if old.friend_uid is not null and new.friend_uid is distinct from old.friend_uid then
    raise exception 'friend_uid is permanent';
  end if;
  return new;
end;
$$;

create trigger profiles_friend_uid_immutable
  before update of friend_uid on public.profiles
  for each row execute function internal.friend_uid_immutable();

-- 待回覆的好友邀請：同意或婉拒就刪除這一列；同一對只會有一筆
create table public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  from_user_id uuid not null references auth.users (id) on delete cascade,
  to_user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (from_user_id, to_user_id),
  check (from_user_id <> to_user_id)
);

create index friend_requests_to_idx on public.friend_requests (to_user_id, created_at desc);
alter table public.friend_requests enable row level security;
revoke all on public.friend_requests from anon, authenticated;

-- ───────────────────────── 內部輔助函式 ─────────────────────────

-- 產生一組沒被用過的 UID
create function internal.friend_uid_generate() returns text
language plpgsql volatile set search_path = ''
as $$
declare
  v_chars constant text := '0123456789';
  v_uid text;
begin
  loop
    v_uid := '';
    for i in 1..9 loop
      v_uid := v_uid || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
    end loop;
    exit when not exists (select 1 from public.profiles where friend_uid = v_uid);
  end loop;
  return v_uid;
end;
$$;

-- 對方的預覽資料（暱稱與造型），不含 id
create function internal.friend_preview(p_user_id uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('name', p.nickname, 'look', internal.friend_look(p.id))
  from public.profiles p where p.id = p_user_id
$$;

-- 用 UID 找人並檢查能不能加；回傳 { ok: true, target, relation } 或 { ok: false, reason }。
-- 對方把我封鎖、UID 不存在一律是 invalid，不洩漏對方的狀態；輸入不存在的 UID 計入錯誤次數（10 分鐘內最多錯 5 次）
create function internal.friend_uid_check(p_uid text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_uid text := upper(btrim(coalesce(p_uid, '')));
  v_target uuid;
begin
  if (
    select count(*) from internal.friend_invite_attempts
    where user_id = v_me and attempted_at > now() - interval '10 minutes'
  ) >= 5 then
    return jsonb_build_object('ok', false, 'reason', 'rate_limited');
  end if;

  select id into v_target from public.profiles where friend_uid = v_uid;
  if v_target is null or exists (
    select 1 from public.friend_blocks where user_id = v_target and blocked_id = v_me
  ) then
    insert into internal.friend_invite_attempts (user_id) values (v_me);
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  if v_target = v_me then
    return jsonb_build_object('ok', false, 'reason', 'self');
  end if;
  if exists (select 1 from public.friend_blocks where user_id = v_me and blocked_id = v_target) then
    return jsonb_build_object('ok', false, 'reason', 'blocked_by_me');
  end if;
  return jsonb_build_object('ok', true, 'target', v_target);
end;
$$;

-- 成為雙向好友（雙方各自最多 50 位，暫定）；成功回傳 true，人數已滿回傳 false
create function internal.friend_make(p_a uuid, p_b uuid) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if (select count(*) from public.friendships where user_id = p_a) >= 50
     or (select count(*) from public.friendships where user_id = p_b) >= 50 then
    return false;
  end if;
  insert into public.friendships (user_id, friend_id) values (p_a, p_b), (p_b, p_a)
  on conflict do nothing;
  delete from public.friend_requests
  where (from_user_id = p_a and to_user_id = p_b) or (from_user_id = p_b and to_user_id = p_a);
  return true;
end;
$$;

-- ───────────────────────── 對外函式 ─────────────────────────

-- 我的 UID；第一次呼叫時產生，之後固定不變
create function public.friend_uid_get() returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid text;
begin
  select friend_uid into v_uid from public.profiles where id = auth.uid();
  if v_uid is null then
    v_uid := internal.friend_uid_generate();
    update public.profiles set friend_uid = v_uid where id = auth.uid() and friend_uid is null;
    select friend_uid into v_uid from public.profiles where id = auth.uid();
  end if;
  return v_uid;
end;
$$;

-- 輸入或掃到 UID 後先預覽對方：{ ok: true, preview: { name, look }, relation } 或 { ok: false, reason }
-- relation：none 可以送邀請；friend 已經是好友；requested 我已送過邀請；incoming 對方已邀請我（可直接同意）
create function public.friend_uid_lookup(p_uid text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_check jsonb := internal.friend_uid_check(p_uid);
  v_target uuid;
  v_relation text := 'none';
begin
  if not (v_check ->> 'ok')::boolean then
    return v_check;
  end if;
  v_target := (v_check ->> 'target')::uuid;
  if exists (select 1 from public.friendships where user_id = v_me and friend_id = v_target) then
    v_relation := 'friend';
  elsif exists (select 1 from public.friend_requests where from_user_id = v_me and to_user_id = v_target) then
    v_relation := 'requested';
  elsif exists (select 1 from public.friend_requests where from_user_id = v_target and to_user_id = v_me) then
    v_relation := 'incoming';
  end if;
  return jsonb_build_object('ok', true, 'preview', internal.friend_preview(v_target), 'relation', v_relation);
end;
$$;

-- 送出好友邀請；對方已經邀請過我時直接成為好友。回傳 { ok: true, result: 'requested' | 'friends' } 或 { ok: false, reason }
create function public.friend_request_send(p_uid text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_check jsonb := internal.friend_uid_check(p_uid);
  v_target uuid;
  v_name text;
begin
  if not (v_check ->> 'ok')::boolean then
    return v_check;
  end if;
  v_target := (v_check ->> 'target')::uuid;
  if exists (select 1 from public.friendships where user_id = v_me and friend_id = v_target) then
    return jsonb_build_object('ok', false, 'reason', 'already_friend');
  end if;

  -- 對方已經邀請我：直接成為好友
  if exists (select 1 from public.friend_requests where from_user_id = v_target and to_user_id = v_me) then
    if not internal.friend_make(v_me, v_target) then
      return jsonb_build_object('ok', false, 'reason', 'full');
    end if;
    return jsonb_build_object('ok', true, 'result', 'friends');
  end if;

  if (select count(*) from public.friendships where user_id = v_me) >= 50 then
    return jsonb_build_object('ok', false, 'reason', 'full');
  end if;
  insert into public.friend_requests (from_user_id, to_user_id) values (v_me, v_target)
  on conflict do nothing;
  if not found then
    return jsonb_build_object('ok', true, 'result', 'requested');
  end if;

  -- 通知對方（對方關掉這類通知時不發）
  if not exists (
    select 1 from public.notification_prefs
    where user_id = v_target and type_prefs -> 'friend_request' ->> 'enabled' = 'false'
  ) then
    select nickname into v_name from public.profiles where id = v_me;
    insert into public.notifications (user_id, type, channels, title, body, link, payload)
    values (
      v_target, 'friend_request', array['in_app'], '好友申請', v_name || ' 想加你為好友',
      '/friends?requests=1',
      jsonb_build_object('icon', jsonb_build_object('kind', 'friend', 'friendId', v_me, 'look', internal.friend_look(v_me)))
    );
  end if;
  return jsonb_build_object('ok', true, 'result', 'requested');
end;
$$;

-- 收到的好友邀請
create function public.friend_request_list() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id,
    'fromName', p.nickname,
    'fromLook', internal.friend_look(r.from_user_id),
    'createdAt', (extract(epoch from r.created_at) * 1000)::bigint
  ) order by r.created_at desc, r.id), '[]'::jsonb)
  from public.friend_requests r
  join public.profiles p on p.id = r.from_user_id
  where r.to_user_id = auth.uid()
    and not exists (
      select 1 from public.friend_blocks b where b.user_id = auth.uid() and b.blocked_id = r.from_user_id
    )
$$;

-- 同意邀請：成為雙向好友，回傳新好友的卡片；{ ok: false, reason: 'full' } 表示任一邊人數已滿
create function public.friend_request_accept(p_request_id uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_from uuid;
begin
  select from_user_id into v_from from public.friend_requests
  where id = p_request_id and to_user_id = v_me;
  if v_from is null then
    raise exception 'not_found' using errcode = 'P0404';
  end if;
  if exists (select 1 from public.friend_blocks where user_id = v_me and blocked_id = v_from) then
    delete from public.friend_requests where id = p_request_id;
    raise exception 'not_found' using errcode = 'P0404';
  end if;
  if not internal.friend_make(v_me, v_from) then
    return jsonb_build_object('ok', false, 'reason', 'full');
  end if;
  return jsonb_build_object('ok', true, 'friend', internal.friend_card(v_me, v_from));
end;
$$;

-- 婉拒邀請：直接刪除，不通知對方
create function public.friend_request_decline(p_request_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.friend_requests where id = p_request_id and to_user_id = auth.uid();
  if not found then
    raise exception 'not_found' using errcode = 'P0404';
  end if;
end;
$$;

-- ───────────────────────── 執行權限 ─────────────────────────

revoke all on function internal.friend_uid_generate() from public, anon, authenticated;
revoke all on function internal.friend_preview(uuid) from public, anon, authenticated;
revoke all on function internal.friend_uid_check(text) from public, anon, authenticated;
revoke all on function internal.friend_make(uuid, uuid) from public, anon, authenticated;

revoke all on function public.friend_uid_get() from public, anon;
revoke all on function public.friend_uid_lookup(text) from public, anon;
revoke all on function public.friend_request_send(text) from public, anon;
revoke all on function public.friend_request_list() from public, anon;
revoke all on function public.friend_request_accept(uuid) from public, anon;
revoke all on function public.friend_request_decline(uuid) from public, anon;

grant execute on function public.friend_uid_get() to authenticated, service_role;
grant execute on function public.friend_uid_lookup(text) to authenticated, service_role;
grant execute on function public.friend_request_send(text) to authenticated, service_role;
grant execute on function public.friend_request_list() to authenticated, service_role;
grant execute on function public.friend_request_accept(uuid) to authenticated, service_role;
grant execute on function public.friend_request_decline(uuid) to authenticated, service_role;
