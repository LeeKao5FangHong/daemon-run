-- 後台讀取計算資料與單一交易寫入（21-supabase-schema design.md
-- 「計算放在 Edge Function，交易寫入交給 Postgres function」「努力值欄位放在前端讀不到的 internal schema」）。
-- 兩支 public 函式只授權給 service_role：Edge Function 以 service role 經由 API 呼叫，前端金鑰呼叫會得到權限錯誤。
-- Supabase 預設會把 public 新函式的 EXECUTE 授權給 anon、authenticated，所以每支都要明確撤銷。
--
-- 錯誤代碼：P0404 紀錄不存在或不屬於該使用者；P0409 依據的 version 已過期。

-- ---------- 每日彙總 ----------

-- 依目前的紀錄重新計算一天的 DailySummary 與努力值彙總；隱藏、已刪除、記錄中的紀錄不計
create function internal.refresh_daily_summary(p_user_id uuid, p_local_date date)
returns void
language sql
set search_path = ''
as $$
  insert into public.daily_summaries as d
    (user_id, local_date, kcal, activity_count, moving_sec, distance_m_by_type)
  select
    p_user_id,
    p_local_date,
    coalesce(sum(a.kcal), 0),
    count(*),
    coalesce(sum(a.moving_sec), 0),
    coalesce(
      (
        select jsonb_object_agg(t.type, t.total)
        from (
          select b.type, sum(b.distance_m) as total
          from public.activities b
          where b.user_id = p_user_id
            and b.local_date = p_local_date
            and not b.hidden
            and b.deleted_at is null
            and b.status <> 'recording'
            and b.distance_m is not null
          group by b.type
        ) t
      ),
      '{}'::jsonb
    )
  from public.activities a
  where a.user_id = p_user_id
    and a.local_date = p_local_date
    and not a.hidden
    and a.deleted_at is null
    and a.status <> 'recording'
  on conflict (user_id, local_date) do update set
    kcal = excluded.kcal,
    activity_count = excluded.activity_count,
    moving_sec = excluded.moving_sec,
    distance_m_by_type = excluded.distance_m_by_type;

  insert into internal.daily_effort_summaries as e (user_id, local_date, effort_raw, effort_counted)
  select
    p_user_id,
    p_local_date,
    coalesce(sum(s.effort_raw), 0),
    coalesce(sum(s.effort_final), 0)
  from public.activities a
  join internal.snapshot_efforts s on s.snapshot_id = a.current_snapshot_id
  where a.user_id = p_user_id
    and a.local_date = p_local_date
    and not a.hidden
    and a.deleted_at is null
    and a.status <> 'recording'
  on conflict (user_id, local_date) do update set
    effort_raw = excluded.effort_raw,
    effort_counted = excluded.effort_counted;
$$;

revoke all on function internal.refresh_daily_summary(uuid, date) from public, anon, authenticated;
grant execute on function internal.refresh_daily_summary(uuid, date) to service_role;

-- ---------- 讀取：get_compute_context ----------

-- 回傳目前的 ParamSet、使用者體重與時區，以及當日計入的紀錄（依開始時間排序）與其目前快照的努力值。
-- 時間以 epoch 毫秒回傳，和計算模組的型別一致。
create function public.get_compute_context(p_user_id uuid, p_local_date date)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'paramSet', (
      select jsonb_build_object('version', p.version, 'params', p.params)
      from internal.param_sets p
      order by p.created_at desc, p.version desc
      limit 1
    ),
    'weightKg', (select pr.weight_kg from public.profiles pr where pr.id = p_user_id),
    'timezone', (select pr.timezone from public.profiles pr where pr.id = p_user_id),
    'activities', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', a.id,
            'version', a.version,
            'type', a.type,
            'source', a.source,
            'localDate', a.local_date,
            'startedAt', (extract(epoch from a.started_at) * 1000)::bigint,
            'endedAt', (extract(epoch from a.ended_at) * 1000)::bigint,
            'elapsedSec', a.elapsed_sec,
            'movingSec', a.moving_sec,
            'distanceM', a.distance_m,
            'ascentM', a.ascent_m,
            'hasTrack', a.has_track,
            'weightKgUsed', es.weight_kg_used,
            'effortFinal', coalesce(se.effort_final, 0)
          )
          order by a.started_at, a.id
        )
        from public.activities a
        left join public.effort_snapshots es on es.id = a.current_snapshot_id
        left join internal.snapshot_efforts se on se.snapshot_id = a.current_snapshot_id
        where a.user_id = p_user_id
          and a.local_date = p_local_date
          and not a.hidden
          and a.deleted_at is null
          and a.status <> 'recording'
      ),
      '[]'::jsonb
    )
  );
$$;

revoke all on function public.get_compute_context(uuid, date) from public, anon, authenticated;
grant execute on function public.get_compute_context(uuid, date) to service_role;

-- ---------- 寫入：save_activity_results ----------

-- 在單一交易內寫入一次操作的全部結果。payload（鍵名為 camelCase，時間為 ISO 字串）：
--   userId            紀錄擁有者
--   activity          選填。expectedVersion 為 null 時新增，否則依版本更新該筆的可變欄位
--   track             選填。{ activityId, points }，新增軌跡
--   results           選填。每筆 { activityId, expectedVersion, reason, ...計算結果 }：
--                     新增快照、區段與努力值，更新紀錄的 kcal、current_snapshot_id 與 version
--   edit              選填。{ activityId, changes }，寫入 ActivityEdit；該筆有新快照時連結快照
--   refreshDates      選填。要重新彙總的當地日期
-- 回傳 { versions: { activityId: version }, snapshots: { activityId: snapshotId } }
create function public.save_activity_results(p_payload jsonb)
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
        avg_speed_mps, max_speed_mps, has_track, note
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
        v_activity ->> 'note'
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
      activity_id, user_id, params_version, reason, weight_kg_used, kcal, kcal_by_met, intensity_minutes
    ) values (
      v_activity_id,
      v_user_id,
      v_result ->> 'paramsVersion',
      v_result ->> 'reason',
      (v_result ->> 'weightKgUsed')::numeric,
      (v_result ->> 'kcal')::numeric,
      coalesce(v_result -> 'kcalByMet', '{}'::jsonb),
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
