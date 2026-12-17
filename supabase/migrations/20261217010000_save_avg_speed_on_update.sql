-- #146：編修手動紀錄的距離或時長後，平均速度沒有更新。
-- 平均速度 = 距離 ÷ 移動時間（02-activity README）。API 已算出新的 avgSpeedMps，
-- 但 save_activity_results 更新既有紀錄時沒有寫入 avg_speed_mps。
-- 1. save_activity_results 更新時一併寫入 avg_speed_mps（以 20261213020000 的定義為底，只多這一欄）。
--    所有更新呼叫都帶完整的紀錄（含目前的 avgSpeedMps），GPS／匯入紀錄的值不會被改掉
-- 2. 修正已被編修過的手動紀錄：avg_speed_mps 改為 distance_m ÷ moving_sec（四捨五入到小數 3 位）。
--    只修正衍生欄位，不改 version，避免使用者開著的編輯畫面因此衝突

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
        avg_speed_mps = (v_activity ->> 'avgSpeedMps')::numeric,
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

update public.activities
set avg_speed_mps = case
  when distance_m is null or moving_sec <= 0 then null
  else round(distance_m / moving_sec, 3)
end
where source = 'manual'
  and avg_speed_mps is distinct from case
    when distance_m is null or moving_sec <= 0 then null
    else round(distance_m / moving_sec, 3)
  end;
