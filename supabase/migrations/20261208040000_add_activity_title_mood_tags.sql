-- 紀錄的標題、心情、標籤（FR-REC-13..15、FR-EDIT-11、12、FR-HIST-08、09；PR #53 改為 MVP，#64 補上後端）。
-- 見 64-align-member-api design.md「標題與心情存在 activities，既有紀錄以預設標題補上」
-- 與「標籤用 tags 與 activity_tags 兩張表」。

-- 預設標題「{時段}的{活動類型}」：依開始時間在紀錄時區的當地時間，含下限不含上限
-- （白天 07:00–15:30、黃昏 15:30–19:00、夜晚 19:00–07:00）。與 src/types/api/activities.ts 的
-- defaultActivityTitle 相同規則；test:db 比對兩邊結果。只在建立時計算一次，之後改類型或時間不改標題。
create function public.default_activity_title(p_type text, p_started_at timestamptz, p_timezone text)
returns text
language sql
stable
set search_path = ''
as $$
  select
    case
      when local_time >= time '07:00' and local_time < time '15:30' then '白天'
      when local_time >= time '15:30' and local_time < time '19:00' then '黃昏'
      else '夜晚'
    end
    || '的'
    || case p_type when 'walk' then '健走' when 'run' then '跑步' else '自行車' end
  from (select (p_started_at at time zone p_timezone)::time as local_time) as t;
$$;

revoke all on function public.default_activity_title(text, timestamptz, text) from public, anon, authenticated;
grant execute on function public.default_activity_title(text, timestamptz, text) to service_role;

-- 標題必填 1–120 字（去掉前後空白後；API 存去掉空白後的值）；心情選填
alter table public.activities
  add column title text check (char_length(btrim(title)) between 1 and 120),
  add column mood text check (mood in ('happy', 'neutral', 'sad'));

update public.activities
set title = public.default_activity_title(type, started_at, timezone)
where title is null;

alter table public.activities alter column title set not null;

-- 標籤：使用者自建，同一使用者的名稱不分英文大小寫不可重複；建立後不可改名
create table public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 20),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create unique index tags_user_lower_name_idx on public.tags (user_id, lower(name));

comment on table public.tags is 'Tag（02-activity/README.md）：只有本人看得到（NFR-COM-02）';

-- 紀錄與標籤的對應：兩邊都以 (id, user_id) 參照，紀錄只能加上同一個使用者的標籤；
-- 刪除紀錄或標籤時一併刪除對應，紀錄本身保留（FR-EDIT-12）
create table public.activity_tags (
  activity_id uuid not null,
  tag_id uuid not null,
  user_id uuid not null,
  primary key (activity_id, tag_id),
  foreign key (activity_id, user_id) references public.activities (id, user_id) on delete cascade,
  foreign key (tag_id, user_id) references public.tags (id, user_id) on delete cascade
);

create index activity_tags_tag_idx on public.activity_tags (tag_id);
create index activity_tags_user_idx on public.activity_tags (user_id);

comment on table public.activity_tags is 'ActivityTag（02-activity/README.md）：activityId + tagId 為複合主鍵';

-- 前端角色只讀自己的列；寫入一律經由 API（service role）
alter table public.tags enable row level security;
alter table public.activity_tags enable row level security;

grant select on public.tags, public.activity_tags to authenticated;

create policy "tags: read own" on public.tags
  for select to authenticated using (user_id = (select auth.uid()));
create policy "activity_tags: read own" on public.activity_tags
  for select to authenticated using (user_id = (select auth.uid()));

-- save_activity_results：新增與更新時寫入 title、mood，帶 tagIds 時取代標籤對應（同一個交易）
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
