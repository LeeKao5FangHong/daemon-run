-- get_compute_context 的 paramSets 改為回傳全部參數版本（29-kcal-effort-compute）。
-- 原本只取最新版本與當日計入紀錄引用的版本；取消隱藏或還原的那筆在查詢當下仍是隱藏或已刪除，
-- 不在當日清單裡，它自己快照的版本就可能缺少，重算時丟出「找不到參數版本」（AC-EDIT-05、AC-EDIT-06）。
-- 參數版本一年只會新增幾個，全部回傳的成本可以忽略。

create or replace function public.get_compute_context(p_user_id uuid, p_local_date date)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with latest as (
    select p.version, p.params
    from internal.param_sets p
    order by p.created_at desc, p.version desc
    limit 1
  ),
  day_activities as (
    select a.*, es.weight_kg_used, es.params_version, se.effort_final
    from public.activities a
    left join public.effort_snapshots es on es.id = a.current_snapshot_id
    left join internal.snapshot_efforts se on se.snapshot_id = a.current_snapshot_id
    where a.user_id = p_user_id
      and a.local_date = p_local_date
      and not a.hidden
      and a.deleted_at is null
      and a.status <> 'recording'
  )
  select jsonb_build_object(
    'paramSet', (select jsonb_build_object('version', l.version, 'params', l.params) from latest l),
    'paramSets', coalesce(
      (
        select jsonb_object_agg(p.version, p.params)
        from internal.param_sets p
      ),
      '{}'::jsonb
    ),
    'weightKg', (select pr.weight_kg from public.profiles pr where pr.id = p_user_id),
    'timezone', (select pr.timezone from public.profiles pr where pr.id = p_user_id),
    'activities', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', d.id,
            'version', d.version,
            'type', d.type,
            'source', d.source,
            'localDate', d.local_date,
            'startedAt', (extract(epoch from d.started_at) * 1000)::bigint,
            'endedAt', (extract(epoch from d.ended_at) * 1000)::bigint,
            'elapsedSec', d.elapsed_sec,
            'movingSec', d.moving_sec,
            'distanceM', d.distance_m,
            'ascentM', d.ascent_m,
            'hasTrack', d.has_track,
            'weightKgUsed', d.weight_kg_used,
            'paramsVersion', d.params_version,
            'effortFinal', coalesce(d.effort_final, 0)
          )
          order by d.started_at, d.id
        )
        from day_activities d
      ),
      '[]'::jsonb
    )
  );
$$;

revoke all on function public.get_compute_context(uuid, date) from public, anon, authenticated;
grant execute on function public.get_compute_context(uuid, date) to service_role;
