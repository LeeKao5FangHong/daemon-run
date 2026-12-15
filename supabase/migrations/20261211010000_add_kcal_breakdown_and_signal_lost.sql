-- 29-kcal-effort-compute：熱量與努力值計算所需的資料庫變更。
-- 1. 區段狀態新增 signal_lost（FR-REC-18，#80 規格 PR #88）
-- 2. 快照新增 kcal_breakdown：各速度區間的熱量明細（FR-KCAL-07）
-- 3. get_compute_context 回傳每筆紀錄目前快照的參數版本，以及這些版本的參數（FR-KCAL-06）
-- 4. save_activity_results 寫入 kcal_breakdown
-- 5. ParamSet 2026-12-10.1：同初版，另加 GPS 訊號中斷門檻（seed.sql 也有同一筆，on conflict 不重複）

alter table public.segments drop constraint segments_status_check;
alter table public.segments add constraint segments_status_check
  check (status in ('counted', 'idle', 'over_speed', 'signal_lost'));

-- 各速度區間一列：{ minKmh, maxKmh, met, durationSec, kcal }；不是努力值，前台可讀
alter table public.effort_snapshots
  add column kcal_breakdown jsonb not null default '[]'
  check (jsonb_typeof(kcal_breakdown) = 'array');

-- ---------- 讀取：get_compute_context ----------

-- paramSet：最新版本，給還沒有快照的紀錄；paramSets：最新版本加上當日紀錄快照引用的版本（版本 → 參數）。
-- 每筆紀錄的 paramsVersion 為目前快照的版本，沒有快照時為 null；重算時沿用它（FR-KCAL-06、AC-KCAL-08）。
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
        where p.version in (select l.version from latest l)
          or p.version in (select d.params_version from day_activities d where d.params_version is not null)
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

-- ---------- 寫入：save_activity_results（加上 kcal_breakdown） ----------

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
        avg_speed_mps, max_speed_mps, has_track, note, title, mood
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
        v_activity ->> 'mood'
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

-- ---------- ParamSet 2026-12-10.1 ----------

insert into internal.param_sets (version, params)
values (
  '2026-12-10.1',
  $json$
  {
    "segmentSec": 60,
    "minDurationSec": 600,
    "speedBands": {
      "walk": [
        { "minKmh": 0, "maxKmh": 5, "met": 3.0, "coef": 1.0 },
        { "minKmh": 5, "maxKmh": null, "met": 4.3, "coef": 1.3 }
      ],
      "run": [
        { "minKmh": 0, "maxKmh": 9, "met": 8.0, "coef": 2.0 },
        { "minKmh": 9, "maxKmh": 12, "met": 9.8, "coef": 2.6 },
        { "minKmh": 12, "maxKmh": null, "met": 11.5, "coef": 3.0 }
      ],
      "ride": [
        { "minKmh": 0, "maxKmh": 16, "met": 4.0, "coef": 1.1 },
        { "minKmh": 16, "maxKmh": 22, "met": 6.8, "coef": 1.9 },
        { "minKmh": 22, "maxKmh": null, "met": 10.0, "coef": 2.6 }
      ]
    },
    "ascentBonus": { "perAscentM": 10, "effort": 1 },
    "dailySoftCap": { "threshold": 150, "overflowFactor": 0.5 },
    "overSpeedKmh": { "walk": 9, "run": 25, "ride": 60 },
    "idleSpeedKmh": 1.5,
    "idlePromptSec": 1800,
    "idleAutoEndSec": 3600,
    "signalLost": { "gapSec": 30, "hAccM": 50 }
  }
  $json$::jsonb
)
on conflict (version) do nothing;
