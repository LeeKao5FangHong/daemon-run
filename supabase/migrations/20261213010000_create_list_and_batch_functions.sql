-- 79-history-filter-api：歷史列表的搜尋、篩選、排序與游標分頁，以及批次刪除與還原（FR-HIST-02..16、FR-EDIT-10、13）。
-- 只新增函式，不改資料表。

-- list_activities：列表與「最近刪除」共用（design.md「列表查詢改用資料庫函式 list_activities」）。
-- security invoker：用使用者 token 呼叫，受 RLS 限制，另以 auth.uid() 限定本人。
-- 回傳依排序排好的 jsonb 陣列，最多 p_limit + 1 筆（多的一筆用來判斷有沒有下一頁）；
-- 每筆的 cursor 帶排序值與開始時間的資料庫文字表示，避免 numeric 與微秒在 JS 來回時失真。
create or replace function public.list_activities(
  p_deleted boolean default false,
  p_keyword text default null,
  p_types text[] default null,
  p_moods text[] default null,
  p_tag_ids uuid[] default null,
  p_include_hidden boolean default false,
  p_min_distance_m numeric default null,
  p_max_distance_m numeric default null,
  p_from_date date default null,
  p_to_date date default null,
  p_sort text default 'default',
  p_after jsonb default null,
  p_limit integer default 20
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with keyword as (
    -- 去掉前後空白；# 開頭只比對標籤名稱，# 之後為空視為不搜尋（FR-HIST-12）
    select
      k.raw like '#%' as tag_only,
      nullif(btrim(case when k.raw like '#%' then substr(k.raw, 2) else k.raw end), '') as term
    from (select coalesce(btrim(p_keyword), '') as raw) k
  ),
  pattern as (
    select
      kw.tag_only,
      case
        when kw.term is null then null
        else '%' || replace(replace(replace(kw.term, '\', '\\'), '%', '\%'), '_', '\_') || '%'
      end as value
    from keyword kw
  ),
  after_row as (
    select
      (p_after ->> 'v')::numeric as v,
      (p_after ->> 'at')::timestamptz as at,
      (p_after ->> 'id')::uuid as id
  ),
  candidates as (
    select
      a.id, a.version, a.type, a.source, a.started_at, a.ended_at, a.local_date, a.elapsed_sec,
      a.moving_sec, a.distance_m, a.ascent_m, a.avg_speed_mps, a.kcal, a.has_track, a.hidden,
      a.edited_at, a.note, a.title, a.mood, a.deleted_at,
      case
        when p_sort in ('distanceDesc', 'distanceAsc') then a.distance_m
        when p_sort in ('kcalDesc', 'kcalAsc') then a.kcal
      end as sort_value
    from public.activities a
    cross join pattern pt
    where a.user_id = (select auth.uid())
      and a.status <> 'recording'
      and (
        case
          when p_deleted then a.deleted_at is not null and a.deleted_at > now() - interval '30 days'
          else a.deleted_at is null
        end
      )
      and (p_include_hidden or not a.hidden)
      and (p_types is null or cardinality(p_types) = 0 or a.type = any (p_types))
      and (p_moods is null or cardinality(p_moods) = 0 or a.mood = any (p_moods))
      and (
        p_tag_ids is null
        or cardinality(p_tag_ids) = 0
        or exists (
          select 1 from public.activity_tags atg
          where atg.activity_id = a.id and atg.tag_id = any (p_tag_ids)
        )
      )
      and (p_min_distance_m is null or a.distance_m >= p_min_distance_m)
      and (p_max_distance_m is null or a.distance_m <= p_max_distance_m)
      and (p_from_date is null or a.local_date >= p_from_date)
      and (p_to_date is null or a.local_date <= p_to_date)
      and (
        pt.value is null
        or (not pt.tag_only and a.title ilike pt.value)
        or exists (
          select 1
          from public.activity_tags atg
          join public.tags t on t.id = atg.tag_id
          where atg.activity_id = a.id and t.name ilike pt.value
        )
      )
  ),
  page as (
    select c.*
    from candidates c
    cross join after_row af
    where p_after is null
      or case
        when p_sort = 'startAsc' then (c.started_at, c.id) > (af.at, af.id)
        when p_sort in ('distanceDesc', 'distanceAsc', 'kcalDesc', 'kcalAsc') then
          case
            when af.v is null then
              c.sort_value is null and (c.started_at, c.id) < (af.at, af.id)
            else
              c.sort_value is null
              or (p_sort in ('distanceAsc', 'kcalAsc') and c.sort_value > af.v)
              or (p_sort in ('distanceDesc', 'kcalDesc') and c.sort_value < af.v)
              or (c.sort_value = af.v and (c.started_at, c.id) < (af.at, af.id))
          end
        else (c.started_at, c.id) < (af.at, af.id)
      end
    order by
      case when p_sort in ('distanceDesc', 'distanceAsc', 'kcalDesc', 'kcalAsc') then c.sort_value is null end,
      case when p_sort in ('distanceAsc', 'kcalAsc') then c.sort_value end asc,
      case when p_sort in ('distanceDesc', 'kcalDesc') then c.sort_value end desc,
      case when p_sort = 'startAsc' then c.started_at end asc,
      case when p_sort = 'startAsc' then c.id end asc,
      case when p_sort <> 'startAsc' then c.started_at end desc,
      case when p_sort <> 'startAsc' then c.id end desc
    limit greatest(p_limit, 1) + 1
  ),
  numbered as (
    select
      p.*,
      row_number() over (
        order by
          case when p_sort in ('distanceDesc', 'distanceAsc', 'kcalDesc', 'kcalAsc') then p.sort_value is null end,
          case when p_sort in ('distanceAsc', 'kcalAsc') then p.sort_value end asc,
          case when p_sort in ('distanceDesc', 'kcalDesc') then p.sort_value end desc,
          case when p_sort = 'startAsc' then p.started_at end asc,
          case when p_sort = 'startAsc' then p.id end asc,
          case when p_sort <> 'startAsc' then p.started_at end desc,
          case when p_sort <> 'startAsc' then p.id end desc
      ) as rn
    from page p
  )
  select coalesce(
    jsonb_agg(
      (to_jsonb(n) - 'sort_value' - 'rn')
        || jsonb_build_object(
          'cursor',
          jsonb_build_object('v', n.sort_value::text, 'at', n.started_at::text, 'id', n.id)
        )
      order by n.rn
    ),
    '[]'::jsonb
  )
  from numbered n;
$$;

revoke all on function public.list_activities(
  boolean, text, text[], text[], uuid[], boolean, numeric, numeric, date, date, text, jsonb, integer
) from public, anon;
grant execute on function public.list_activities(
  boolean, text, text[], text[], uuid[], boolean, numeric, numeric, date, date, text, jsonb, integer
) to authenticated, service_role;

-- save_activity_batch：在單一交易中依序呼叫 save_activity_results（design.md「批次寫入用 save_activity_batch
-- 在單一交易中依序呼叫 save_activity_results」）。任一 payload 失敗時整個函式回滾，所有紀錄不變（FR-EDIT-10）。
-- 回傳每個 payload 的結果陣列。只給 service role。
create or replace function public.save_activity_batch(p_payloads jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_payload jsonb;
  v_results jsonb := '[]'::jsonb;
begin
  if p_payloads is null or jsonb_typeof(p_payloads) <> 'array' then
    raise exception 'payloads must be an array' using errcode = '22023';
  end if;

  for v_payload in select value from jsonb_array_elements(p_payloads)
  loop
    v_results := v_results || jsonb_build_array(public.save_activity_results(v_payload));
  end loop;

  return v_results;
end;
$$;

revoke all on function public.save_activity_batch(jsonb) from public, anon, authenticated;
grant execute on function public.save_activity_batch(jsonb) to service_role;
