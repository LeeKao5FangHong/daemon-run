-- 每日運動目標（#113，113-daily-goal-minutes design.md「每日目標用 nullable smallint 加 check 限制」）：
-- 選填，5–180 分鐘且為 5 的倍數，預設 null 表示沒有設定（FR-PROF-06、AC-PROF-06）。
-- weekly_goal_count、weekly_goal_changes 與觸發器先保留，趨勢與徽章還在讀（issue #113 Out of scope）。

alter table public.profiles
  add column daily_goal_minutes smallint
    check (daily_goal_minutes between 5 and 180 and daily_goal_minutes % 5 = 0);

comment on column public.profiles.daily_goal_minutes is
  '每日運動目標分鐘數，5–180 且為 5 的倍數；null 表示沒有設定（01-member/README.md）';

-- 本人以前端角色更新；RLS 的 "profiles: update own" 限制在本人那一列
grant update (daily_goal_minutes) on public.profiles to authenticated;
