-- 徽章判斷的寫入（#38；06-badge/badge.md FR-BADGE-04、06、NFR-BADGE-02）：
-- 進度、取得時間與發放紀錄在同一個交易寫入，回傳這次新發放的徽章 id。只給 service role 呼叫。

create function public.save_badge_results(p_user_id uuid, p_activity_id uuid, p_rows jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  item record;
  granted uuid[] := '{}';
begin
  for item in
    select
      (value ->> 'badgeId')::uuid as badge_id,
      (value ->> 'progress')::numeric as progress,
      (value ->> 'reached')::boolean as reached
    from jsonb_array_elements(p_rows)
  loop
    insert into public.user_badges (user_id, badge_id, progress)
    values (p_user_id, item.badge_id, item.progress)
    on conflict (user_id, badge_id) do update set progress = excluded.progress;

    if item.reached then
      -- granted_at 是 null 才寫得進去，同時呼叫也只有一邊成功
      update public.user_badges
      set granted_at = now()
      where user_id = p_user_id and badge_id = item.badge_id and granted_at is null;

      if found then
        insert into public.badge_grant_logs (user_id, badge_id, action, reason, activity_id)
        values (p_user_id, item.badge_id, 'grant', 'threshold_reached', p_activity_id);
        granted := granted || item.badge_id;
      end if;
    end if;
  end loop;

  return to_jsonb(granted);
end;
$$;

revoke all on function public.save_badge_results(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.save_badge_results(uuid, uuid, jsonb) to service_role;
