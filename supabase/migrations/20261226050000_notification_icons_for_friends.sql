-- 通知左側的圖示資料（payload.icon）：好友提醒顯示發送者的頭像（造型）。
-- 其餘函式不變，只在建立通知時多寫 payload；create or replace 會保留原本的授權。

create or replace function public.friend_nudge(p_friend_id uuid) returns text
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

  -- 通知文案用對方替我取的備註，沒有就用我的暱稱（「好友名 提醒你去運動！」，名稱後有空格）
  select coalesce(
    (select remark from public.friendships where user_id = p_friend_id and friend_id = v_me),
    (select nickname from public.profiles where id = v_me)
  ) into v_label;
  insert into public.notifications (user_id, type, channels, title, body, link, payload)
  values (
    p_friend_id, 'friend_nudge', array['in_app'], '好友提醒', v_label || ' 提醒你去運動！', '/friends',
    jsonb_build_object('icon', jsonb_build_object('kind', 'friend', 'friendId', v_me, 'look', internal.friend_look(v_me)))
  );
  return 'sent';
end;
$$;
