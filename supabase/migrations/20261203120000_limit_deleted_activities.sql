-- 刪除滿 30 天的紀錄不再出現在「最近刪除」，也不能還原（FR-EDIT-08、AC-EDIT-07）。
-- 列表與最近刪除由前端直接查表，所以在讀取政策排除；永久刪除的排程屬於帳號與資料清除的工作，不在本 change。

drop policy "activities: read own" on public.activities;

create policy "activities: read own" on public.activities
  for select to authenticated using (
    user_id = (select auth.uid())
    and (deleted_at is null or deleted_at > now() - interval '30 days')
  );
