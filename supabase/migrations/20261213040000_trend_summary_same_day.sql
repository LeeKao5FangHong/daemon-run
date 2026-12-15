-- 趨勢比較改為「進行中的週期比到同一天」（35-trend-year-summary；FR-TRD-01、AC-TRD-01、02、11）。
-- anchor 所在週期包含今天（使用者時區）時，本期算到今天，上期算到上一個週期的同一天；
-- 上期沒有同一天時算到上期最後一天（3/31 對 2/28；2/29 對前一年 2/28）。已結束的週期整期對整期。
-- 日期一律用 local_date，已依紀錄時區切分（NFR-TRD-02、NFR-COM-10）。

-- ---------- 兩期的日期範圍 ----------

-- 純日期計算，today 由呼叫端傳入，方便測試指定。只給後台與測試使用
create function public.get_trend_ranges(p_period text, p_anchor_date date, p_today date)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_step interval;
  v_from date;
  v_to date;
  v_prev_from date;
  v_prev_to date;
begin
  if p_period = 'week' then
    v_from := date_trunc('week', p_anchor_date)::date;
    v_step := interval '7 days';
  elsif p_period = 'month' then
    v_from := date_trunc('month', p_anchor_date)::date;
    v_step := interval '1 month';
  elsif p_period = 'year' then
    v_from := date_trunc('year', p_anchor_date)::date;
    v_step := interval '1 year';
  else
    raise exception 'period must be week, month or year' using errcode = '22023';
  end if;

  v_to := (v_from + v_step)::date - 1;
  v_prev_from := (v_from - v_step)::date;
  v_prev_to := v_from - 1;

  -- 進行中的週期：本期截到今天；上期以曆法往前推同樣的位移，月、年遇到不存在的日期會落在該月最後一天
  if p_today between v_from and v_to then
    v_to := p_today;
    v_prev_to := least((p_today - v_step)::date, v_prev_to);
  end if;

  return jsonb_build_object(
    'currentFrom', v_from,
    'currentTo', v_to,
    'previousFrom', v_prev_from,
    'previousTo', v_prev_to
  );
end;
$$;

revoke all on function public.get_trend_ranges(text, date, date) from public, anon, authenticated;
grant execute on function public.get_trend_ranges(text, date, date) to service_role;

-- ---------- 期間總量 ----------

-- 簽章不變，create or replace 保留原本的 grant／revoke。回傳的 from、to 為實際加總的日期範圍
create or replace function public.get_trend_summary(p_period text, p_anchor_date date)
returns jsonb
language plpgsql
stable
-- authenticated 不能執行 internal 與 get_trend_ranges；只查 auth.uid() 的資料，所以用 security definer 代為呼叫
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_today date;
  v_ranges jsonb;
begin
  -- 今天依使用者個人資料的時區；沒有個人資料時 API 會先回 profile_required，這裡退回 UTC
  v_today := (
    now() at time zone coalesce(
      (select p.timezone from public.profiles p where p.id = v_user_id),
      'UTC'
    )
  )::date;
  v_ranges := public.get_trend_ranges(p_period, p_anchor_date, v_today);

  if v_user_id is null then
    return null;
  end if;

  return jsonb_build_object(
    'current', internal.period_totals(
      v_user_id, (v_ranges->>'currentFrom')::date, (v_ranges->>'currentTo')::date
    ),
    'previous', internal.period_totals(
      v_user_id, (v_ranges->>'previousFrom')::date, (v_ranges->>'previousTo')::date
    )
  );
end;
$$;
