-- 被催促的提示小窗：名稱與備註分開給。fromName 一律是對方的暱稱，
-- fromRemark 是我替對方取的備註（沒有備註是 null），小窗顯示成「暱稱（備註）」，和好友列表一致
create or replace function public.friend_incoming_nudges_take() returns jsonb
language sql security definer set search_path = ''
as $$
  with taken as (
    update public.friend_nudges set delivered_at = now()
    where to_user_id = auth.uid() and delivered_at is null
    returning id, from_user_id, created_at
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', t.id,
    'fromName', (select nickname from public.profiles where id = t.from_user_id),
    'fromRemark', (select remark from public.friendships where user_id = auth.uid() and friend_id = t.from_user_id),
    'fromLook', internal.friend_look(t.from_user_id)
  ) order by t.created_at), '[]'::jsonb)
  from taken t
$$;
