-- get_compute_context 取最新 ParamSet 時只依 version 排序（29-kcal-effort-compute）。
-- 版本格式是「日期.序號」（例如 2026-12-10.1），字串排序就是時間順序。原本先依 created_at 排序：
-- db reset 時 migration 先寫入 2026-12-10.1、seed.sql 之後才寫入 2026-12-03.1，
-- 舊版的建立時間反而較晚而被當成最新版，新紀錄就不會判斷 signal_lost。
-- 已推到驗證用專案的 20261211020000 不改，另以這個 migration 取代函式定義。

create or replace function public.get_compute_context(p_user_id uuid, p_local_date date)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with latest as (
    select p.version, p.params
    from internal.param_sets p
    order by p.version desc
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
