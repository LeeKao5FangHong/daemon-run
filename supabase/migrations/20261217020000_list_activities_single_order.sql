-- 79-history-filter-api 後續：list_activities 的排序只定義一次。
-- 原本 page 的 order by 與 numbered 的 row_number() 各寫一份相同的排序，以後只改一處時，
-- 取出的資料與回傳順序會不一致，游標取到錯的一筆而跨頁重複或遺漏（FR-HIST-15）。
-- 改成在 page 以 window 定義排序一次，取資料與回傳順序共用同一個 rn。參數、回傳格式與權限不變
-- （create or replace 保留原本的 grant）。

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
    -- 排序只在 window ordered 定義一次：取哪幾筆（order by rn limit）與回傳陣列的順序（jsonb_agg order by rn）共用
    select c.*, row_number() over ordered as rn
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
    window ordered as (
      order by
        case when p_sort in ('distanceDesc', 'distanceAsc', 'kcalDesc', 'kcalAsc') then c.sort_value is null end,
        case when p_sort in ('distanceAsc', 'kcalAsc') then c.sort_value end asc,
        case when p_sort in ('distanceDesc', 'kcalDesc') then c.sort_value end desc,
        case when p_sort = 'startAsc' then c.started_at end asc,
        case when p_sort = 'startAsc' then c.id end asc,
        case when p_sort <> 'startAsc' then c.started_at end desc,
        case when p_sort <> 'startAsc' then c.id end desc
    )
    order by rn
    limit greatest(p_limit, 1) + 1
  )
  select coalesce(
    jsonb_agg(
      (to_jsonb(p) - 'sort_value' - 'rn')
        || jsonb_build_object(
          'cursor',
          jsonb_build_object('v', p.sort_value::text, 'at', p.started_at::text, 'id', p.id)
        )
      order by p.rn
    ),
    '[]'::jsonb
  )
  from page p;
$$;
