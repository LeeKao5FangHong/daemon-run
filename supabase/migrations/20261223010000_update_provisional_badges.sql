-- 暫定徽章清單更新（接續 20261218010000_seed_provisional_badges.sql）。名稱與門檻仍待團隊確認。
-- 1. 拿掉「累積一萬公尺」：改為封存，已經取得的紀錄與通知照舊保留，列表不再顯示。
-- 2. 新增「健走 100 公里」「自行車 100 公里」「累計 1000 大卡」「2027 農曆新年」。
-- 3. 期間限定徽章的期間改為三天，依台灣時間（+08）、結束時間不含：
--    聖誕節 = 當天與前兩天；元旦、農曆新年 = 前一天、當天、隔天。
-- 4. 新增「鐵人三項」：多條件規則 { conditions: [...] }，健走、跑步、自行車各累計 100 公里都達標才取得，
--    進度是已達標的條數（0–3）。
-- id 固定，各環境相同；重跑不重複建立。圖示隨前端部署在 public/badges/。

update public.badges
set status = 'archived', updated_at = now()
where id = 'b0000000-0000-4000-8000-000000000008';

update public.badges
set description = '在 2026.12.23～12.25 紀錄一筆運動',
    starts_at = '2026-12-23 00:00:00+08',
    ends_at = '2026-12-26 00:00:00+08',
    updated_at = now()
where id = 'b0000000-0000-4000-8000-000000000010';

update public.badges
set description = '在 2026.12.31～2027.01.02 紀錄一筆運動',
    starts_at = '2026-12-31 00:00:00+08',
    ends_at = '2027-01-03 00:00:00+08',
    updated_at = now()
where id = 'b0000000-0000-4000-8000-000000000011';

insert into public.badges (id, name, description, icon_url, category, rule, starts_at, ends_at, status)
values
  ('b0000000-0000-4000-8000-000000000012', '健走 100 公里', '累計健走達 100 公里',
    '/badges/badge-walk-100km.svg', 'count',
    '{"metric": "distance", "threshold": 100, "activityType": "walk"}', null, null, 'active'),
  ('b0000000-0000-4000-8000-000000000013', '自行車 100 公里', '累計騎自行車達 100 公里',
    '/badges/badge-ride-100km.svg', 'count',
    '{"metric": "distance", "threshold": 100, "activityType": "ride"}', null, null, 'active'),
  ('b0000000-0000-4000-8000-000000000014', '累計 1000 大卡', '累計消耗 1000 大卡',
    '/badges/badge-calories-1000.svg', 'count',
    '{"metric": "kcal", "threshold": 1000}', null, null, 'active'),
  ('b0000000-0000-4000-8000-000000000015', '2027 農曆新年',
    '在 2027.02.05～02.07 紀錄一筆運動',
    '/badges/badge-lunar-new-year-2027.svg', 'limited',
    '{"metric": "activity_count", "threshold": 1}',
    '2027-02-05 00:00:00+08', '2027-02-08 00:00:00+08', 'active'),
  ('b0000000-0000-4000-8000-000000000016', '鐵人三項', '健走、跑步、自行車各累積 100 公里',
    '/badges/badge-ironman.svg', 'count',
    '{"conditions": [
      {"metric": "distance", "threshold": 100, "activityType": "walk"},
      {"metric": "distance", "threshold": 100, "activityType": "run"},
      {"metric": "distance", "threshold": 100, "activityType": "ride"}
    ]}', null, null, 'active')
on conflict (id) do nothing;
