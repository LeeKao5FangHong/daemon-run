-- 前端權限與 RLS 政策（NFR-COM-02、NFR-COM-03）
-- 原則：前端只讀自己的資料；可直接寫的只有自己的 profiles、notification_prefs 與 notifications.read_at。
-- 紀錄的新增、編修、隱藏、刪除、還原一律走 Edge Function（service_role 不受 RLS 限制）。
--
-- Supabase 預設把 public 表的全部權限授權給 anon、authenticated。這裡先全部撤銷，
-- 再逐表授權需要的動作，RLS 政策再限制到自己的列，兩層都要通過。

revoke all on all tables in schema public from anon, authenticated;

-- ---------- profiles：讀、建立、修改自己那一列 ----------
-- deletion_requested_at 只能透過刪除帳號端點與 cancel_account_deletion 改動，不開放直接寫入。

grant select on public.profiles to authenticated;
grant insert (id, nickname, avatar_url, weight_kg, birth_year, timezone, unit_system, default_activity_type, weekly_goal_count)
  on public.profiles to authenticated;
grant update (nickname, avatar_url, weight_kg, birth_year, timezone, unit_system, default_activity_type, weekly_goal_count)
  on public.profiles to authenticated;

create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: insert own" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ---------- 紀錄相關：只讀自己的 ----------

grant select on public.activities, public.activity_tracks, public.activity_edits,
  public.effort_snapshots, public.segments, public.daily_summaries, public.user_badges
  to authenticated;

create policy "activities: read own" on public.activities
  for select to authenticated using (user_id = (select auth.uid()));
create policy "activity_tracks: read own" on public.activity_tracks
  for select to authenticated using (user_id = (select auth.uid()));
create policy "activity_edits: read own" on public.activity_edits
  for select to authenticated using (user_id = (select auth.uid()));
create policy "effort_snapshots: read own" on public.effort_snapshots
  for select to authenticated using (user_id = (select auth.uid()));
create policy "segments: read own" on public.segments
  for select to authenticated using (user_id = (select auth.uid()));
create policy "daily_summaries: read own" on public.daily_summaries
  for select to authenticated using (user_id = (select auth.uid()));
create policy "user_badges: read own" on public.user_badges
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------- 通知：讀自己的，只能改已讀時間 ----------

grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy "notifications: read own" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications: mark own as read" on public.notifications
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update on public.notification_prefs to authenticated;

create policy "notification_prefs: read own" on public.notification_prefs
  for select to authenticated using (user_id = (select auth.uid()));
create policy "notification_prefs: insert own" on public.notification_prefs
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "notification_prefs: update own" on public.notification_prefs
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------- 徽章 ----------

grant select on public.badges to authenticated;

create policy "badges: read active" on public.badges
  for select to authenticated using (status = 'active');

-- badge_grant_logs：前端不可讀寫，不授權也不加政策
