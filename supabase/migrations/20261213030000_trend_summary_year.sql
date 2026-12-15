-- get_trend_summary 加入 year（35-trend-year-summary；FR-TRD-07 年檢視的後端部分）。
-- 年為 anchor 所在曆年的 1/1–12/31，上期為前一個曆年；比照月以上一個曆月比較的做法。
-- 日期一律用 local_date，已依紀錄時區切分（NFR-TRD-02、NFR-COM-10）。
-- 簽章不變，create or replace 會保留原本的 grant／revoke。

create or replace function public.get_trend_summary(p_period text, p_anchor_date date)
returns jsonb
language plpgsql
stable
-- authenticated 不能執行 internal 的函式；只查 auth.uid() 的資料，所以用 security definer 代為呼叫
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_from date;
  v_to date;
  v_prev_from date;
  v_prev_to date;
begin
  if p_period = 'week' then
    v_from := date_trunc('week', p_anchor_date)::date;
    v_to := v_from + 6;
    v_prev_from := v_from - 7;
    v_prev_to := v_from - 1;
  elsif p_period = 'month' then
    v_from := date_trunc('month', p_anchor_date)::date;
    v_to := (v_from + interval '1 month')::date - 1;
    v_prev_from := (v_from - interval '1 month')::date;
    v_prev_to := v_from - 1;
  elsif p_period = 'year' then
    v_from := date_trunc('year', p_anchor_date)::date;
    v_to := (v_from + interval '1 year')::date - 1;
    v_prev_from := (v_from - interval '1 year')::date;
    v_prev_to := v_from - 1;
  else
    raise exception 'period must be week, month or year' using errcode = '22023';
  end if;

  if v_user_id is null then
    return null;
  end if;

  return jsonb_build_object(
    'current', internal.period_totals(v_user_id, v_from, v_to),
    'previous', internal.period_totals(v_user_id, v_prev_from, v_prev_to)
  );
end;
$$;
