-- 紀錄總覽可以只看一種運動，期間總量多回傳各類型的次數（#110）。
-- 每日彙總沒有分類型的次數，直接數紀錄；條件和每日彙總相同（未隱藏、未刪除、已結束）。
create or replace function internal.period_totals(p_user_id uuid, p_from date, p_to date)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'from', p_from,
    'to', p_to,
    'kcal', coalesce(sum(d.kcal), 0),
    'movingSec', coalesce(sum(d.moving_sec), 0),
    'activityCount', coalesce(sum(d.activity_count), 0),
    'activeDays', count(*) filter (where d.activity_count > 0),
    'distanceMByType', coalesce(
      (
        select jsonb_object_agg(t.key, t.total)
        from (
          select e.key, sum(e.value::numeric) as total
          from public.daily_summaries x, jsonb_each_text(x.distance_m_by_type) e
          where x.user_id = p_user_id and x.local_date between p_from and p_to
          group by e.key
        ) t
      ),
      '{}'::jsonb
    ),
    'activityCountByType', coalesce(
      (
        select jsonb_object_agg(t.type, t.total)
        from (
          select a.type, count(*) as total
          from public.activities a
          where a.user_id = p_user_id
            and a.local_date between p_from and p_to
            and not a.hidden
            and a.deleted_at is null
            and a.status <> 'recording'
          group by a.type
        ) t
      ),
      '{}'::jsonb
    )
  )
  from public.daily_summaries d
  where d.user_id = p_user_id and d.local_date between p_from and p_to;
$$;
