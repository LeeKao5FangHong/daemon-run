-- 81-gps-upload-api：GPS 即時紀錄結束時一次上傳所需的資料庫變更。
-- 1. activities.pauses：暫停時段 [{ "from": epoch 毫秒, "to": epoch 毫秒 }]，沒有暫停為空陣列（FR-REC-17）
-- 2. end_reason 接受 max_duration：到達單筆最長時長 12 小時（FR-REC-22）
-- 3. save_activity_results 新增紀錄時寫入 end_reason 與 pauses；更新時不改這兩欄（編修不能改暫停與結束原因）
-- 4. get_compute_context 每筆紀錄回傳 pauses，重算時扣掉暫停（NFR-COM-12）
-- 兩個函式以 20261211010000（save_activity_results）與 20261212010000（get_compute_context）的定義為底。

alter table public.activities
  add column pauses jsonb not null default '[]'
  check (jsonb_typeof(pauses) = 'array');

alter table public.activities drop constraint activities_end_reason_check;
alter table public.activities add constraint activities_end_reason_check
  check (end_reason in ('manual', 'idle_auto', 'max_duration'));

-- ---------- 寫入：save_activity_results（新增時寫入 end_reason、pauses） ----------

create or replace function public.save_activity_results(p_payload jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_user_id uuid := (p_payload ->> 'userId')::uuid;
  v_activity jsonb := p_payload -> 'activity';
  v_result jsonb;
  v_segment jsonb;
  v_snapshot_id uuid;
  v_activity_id uuid;
  v_version integer;
  v_versions jsonb := '{}'::jsonb;
  v_snapshots jsonb := '{}'::jsonb;
  v_date date;
begin
  if v_user_id is null then
    raise exception 'userId is required' using errcode = '22023';
  end if;

  if v_activity is not null and jsonb_typeof(v_activity) = 'object' then
    v_activity_id := (v_activity ->> 'id')::uuid;

    if v_activity ->> 'expectedVersion' is null then
      insert into public.activities (
        id, user_id, type, source, status, started_at, ended_at, raw_started_at, raw_ended_at,
        timezone, local_date, elapsed_sec, moving_sec, distance_m, ascent_m, descent_m,
        avg_speed_mps, max_speed_mps, has_track, note, title, mood, end_reason, pauses
      ) values (
        v_activity_id,
        v_user_id,
        v_activity ->> 'type',
        v_activity ->> 'source',
        'computed',
        (v_activity ->> 'startedAt')::timestamptz,
        (v_activity ->> 'endedAt')::timestamptz,
        (v_activity ->> 'rawStartedAt')::timestamptz,
        (v_activity ->> 'rawEndedAt')::timestamptz,
        v_activity ->> 'timezone',
        (v_activity ->> 'localDate')::date,
        (v_activity ->> 'elapsedSec')::integer,
        (v_activity ->> 'movingSec')::integer,
        (v_activity ->> 'distanceM')::numeric,
        (v_activity ->> 'ascentM')::numeric,
        (v_activity ->> 'descentM')::numeric,
        (v_activity ->> 'avgSpeedMps')::numeric,
        (v_activity ->> 'maxSpeedMps')::numeric,
        (v_activity ->> 'hasTrack')::boolean,
        v_activity ->> 'note',
        v_activity ->> 'title',
        v_activity ->> 'mood',
        v_activity ->> 'endReason',
        coalesce(v_activity -> 'pauses', '[]'::jsonb)
      )
      returning version into v_version;
    else
      update public.activities set
        type = v_activity ->> 'type',
        started_at = (v_activity ->> 'startedAt')::timestamptz,
        ended_at = (v_activity ->> 'endedAt')::timestamptz,
        local_date = (v_activity ->> 'localDate')::date,
        elapsed_sec = (v_activity ->> 'elapsedSec')::integer,
        moving_sec = (v_activity ->> 'movingSec')::integer,
        distance_m = (v_activity ->> 'distanceM')::numeric,
        ascent_m = (v_activity ->> 'ascentM')::numeric,
        note = v_activity ->> 'note',
        title = v_activity ->> 'title',
        mood = v_activity ->> 'mood',
        hidden = coalesce((v_activity ->> 'hidden')::boolean, false),
        deleted_at = (v_activity ->> 'deletedAt')::timestamptz,
        edited_at = (v_activity ->> 'editedAt')::timestamptz,
        version = version + 1
      where id = v_activity_id
        and user_id = v_user_id
        and version = (v_activity ->> 'expectedVersion')::integer
      returning version into v_version;

      if v_version is null then
        if exists (select 1 from public.activities where id = v_activity_id and user_id = v_user_id) then
          raise exception 'conflict' using errcode = 'P0409';
        end if;
        raise exception 'not_found' using errcode = 'P0404';
      end if;
    end if;

    v_versions := v_versions || jsonb_build_object(v_activity_id::text, v_version);

    -- 有帶 tagIds 時以它取代這筆的標籤；外鍵確保標籤屬於同一個使用者
    if jsonb_typeof(v_activity -> 'tagIds') = 'array' then
      delete from public.activity_tags where activity_id = v_activity_id;
      insert into public.activity_tags (activity_id, tag_id, user_id)
      select v_activity_id, value::uuid, v_user_id
      from jsonb_array_elements_text(v_activity -> 'tagIds')
      on conflict do nothing;
    end if;
  end if;

  if p_payload -> 'track' is not null and jsonb_typeof(p_payload -> 'track') = 'object' then
    insert into public.activity_tracks (activity_id, user_id, points)
    values (
      (p_payload -> 'track' ->> 'activityId')::uuid,
      v_user_id,
      p_payload -> 'track' -> 'points'
    );
  end if;

  for v_result in select value from jsonb_array_elements(coalesce(p_payload -> 'results', '[]'::jsonb))
  loop
    v_activity_id := (v_result ->> 'activityId')::uuid;

    insert into public.effort_snapshots (
      activity_id, user_id, params_version, reason, weight_kg_used, kcal, kcal_by_met, kcal_breakdown,
      intensity_minutes
    ) values (
      v_activity_id,
      v_user_id,
      v_result ->> 'paramsVersion',
      v_result ->> 'reason',
      (v_result ->> 'weightKgUsed')::numeric,
      (v_result ->> 'kcal')::numeric,
      coalesce(v_result -> 'kcalByMet', '{}'::jsonb),
      coalesce(v_result -> 'kcalBreakdown', '[]'::jsonb),
      coalesce(v_result -> 'intensityMinutes', '{}'::jsonb)
    )
    returning id into v_snapshot_id;

    insert into internal.snapshot_efforts (
      snapshot_id, user_id, effort_from_segments, ascent_bonus, effort_raw, daily_effort_before, effort_final
    ) values (
      v_snapshot_id,
      v_user_id,
      (v_result ->> 'effortFromSegments')::numeric,
      (v_result ->> 'ascentBonus')::numeric,
      (v_result ->> 'effortRaw')::numeric,
      (v_result ->> 'dailyEffortBefore')::numeric,
      (v_result ->> 'effortFinal')::numeric
    );

    for v_segment in select value from jsonb_array_elements(coalesce(v_result -> 'segments', '[]'::jsonb))
    loop
      insert into public.segments (
        snapshot_id, idx, user_id, start_t, end_t, duration_sec, distance_m, ascent_m, avg_speed_mps, status
      ) values (
        v_snapshot_id,
        (v_segment ->> 'idx')::integer,
        v_user_id,
        (v_segment ->> 'startT')::timestamptz,
        (v_segment ->> 'endT')::timestamptz,
        (v_segment ->> 'durationSec')::integer,
        (v_segment ->> 'distanceM')::numeric,
        (v_segment ->> 'ascentM')::numeric,
        (v_segment ->> 'avgSpeedMps')::numeric,
        v_segment ->> 'status'
      );

      insert into internal.segment_efforts (snapshot_id, idx, coef, effort)
      values (
        v_snapshot_id,
        (v_segment ->> 'idx')::integer,
        (v_segment ->> 'coef')::numeric,
        (v_segment ->> 'effort')::numeric
      );
    end loop;

    insert into internal.activity_efforts (activity_id, user_id, effort)
    values (v_activity_id, v_user_id, (v_result ->> 'effortFinal')::numeric)
    on conflict (activity_id) do update set effort = excluded.effort;

    v_version := null;
    update public.activities set
      kcal = (v_result ->> 'kcal')::numeric,
      current_snapshot_id = v_snapshot_id,
      version = version + 1
    where id = v_activity_id
      and user_id = v_user_id
      and (v_result ->> 'expectedVersion' is null or version = (v_result ->> 'expectedVersion')::integer)
    returning version into v_version;

    if v_version is null then
      if exists (select 1 from public.activities where id = v_activity_id and user_id = v_user_id) then
        raise exception 'conflict' using errcode = 'P0409';
      end if;
      raise exception 'not_found' using errcode = 'P0404';
    end if;

    v_versions := v_versions || jsonb_build_object(v_activity_id::text, v_version);
    v_snapshots := v_snapshots || jsonb_build_object(v_activity_id::text, v_snapshot_id);
  end loop;

  if p_payload -> 'edit' is not null and jsonb_typeof(p_payload -> 'edit') = 'object' then
    v_activity_id := (p_payload -> 'edit' ->> 'activityId')::uuid;
    insert into public.activity_edits (activity_id, user_id, changes, snapshot_id)
    values (
      v_activity_id,
      v_user_id,
      p_payload -> 'edit' -> 'changes',
      (v_snapshots ->> v_activity_id::text)::uuid
    );
  end if;

  for v_date in
    select distinct value::date
    from jsonb_array_elements_text(coalesce(p_payload -> 'refreshDates', '[]'::jsonb))
  loop
    perform internal.refresh_daily_summary(v_user_id, v_date);
  end loop;

  return jsonb_build_object('versions', v_versions, 'snapshots', v_snapshots);
end;
$$;

revoke all on function public.save_activity_results(jsonb) from public, anon, authenticated;
grant execute on function public.save_activity_results(jsonb) to service_role;

-- ---------- 讀取：get_compute_context（每筆紀錄加上 pauses） ----------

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
            'pauses', d.pauses,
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
