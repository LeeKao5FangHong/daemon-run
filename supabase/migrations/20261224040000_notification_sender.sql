-- 通知記下是誰觸發的（目前只有好友催促用），通知卡片左側才能顯示對方的頭像。
-- 對方刪除帳號時只清掉這個欄位，通知照舊保留。
alter table public.notifications
  add column from_user_id uuid references auth.users (id) on delete set null;

-- 好友催促通知記下催促的人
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

  -- 通知文案用對方替我取的備註，沒有就用我的暱稱（「好友名」提醒你去運動！）
  select coalesce(
    (select remark from public.friendships where user_id = p_friend_id and friend_id = v_me),
    (select nickname from public.profiles where id = v_me)
  ) into v_label;
  insert into public.notifications (user_id, type, channels, title, body, link, from_user_id)
  values (p_friend_id, 'friend_nudge', array['in_app'], '好友提醒', v_label || '提醒你去運動！', '/friends', v_me);
  return 'sent';
end;
$$;

-- 通知列表用：回傳我的通知裡「觸發者」的造型，格式 { "<通知 id>": { colorId, faceId, hatId, accessoryId } }。
-- 只看得到自己的通知；對方已不是好友（刪除好友）時仍顯示頭像，因為通知本身就是好友關係下產生的。
create function public.notification_sender_looks(p_notification_ids uuid[]) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_object_agg(n.id, internal.friend_look(n.from_user_id)), '{}'::jsonb)
  from public.notifications n
  where n.id = any (p_notification_ids)
    and n.user_id = auth.uid()
    and n.from_user_id is not null
$$;
revoke all on function public.notification_sender_looks(uuid[]) from public, anon;
grant execute on function public.notification_sender_looks(uuid[]) to authenticated;
