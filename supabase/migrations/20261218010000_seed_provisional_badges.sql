-- 38-badge-list-and-grant：暫定 MVP 徽章清單（design.md「徽章清單決定」「前端改接後端的決定」）。
-- 名稱與門檻仍待團隊確認，之後改清單另寫遷移檔。收集類（收集 5／10 枚）要等規格加上
-- 已取得徽章數的 metric，這裡不放。id 固定，各環境相同；重跑不重複建立。
-- 圖示隨前端部署在 public/badges/；run-100km 還沒有圖示，前端載入失敗時換成 unknown 徽章。
-- 期間限定徽章依台灣時間（+08）的當天，結束時間不含（_shared/badges.ts 的 inPeriod）。

insert into public.badges (id, name, description, icon_url, category, rule, starts_at, ends_at, status)
values
  ('b0000000-0000-4000-8000-000000000001', '第一次紀錄', '第一次完成一筆紀錄',
    '/badges/badge-first-record.svg', 'count',
    '{"metric": "activity_count", "threshold": 1}', null, null, 'active'),
  ('b0000000-0000-4000-8000-000000000002', '第一次跑步', '第一次完成一筆跑步紀錄',
    '/badges/badge-first-run.svg', 'count',
    '{"metric": "activity_count", "threshold": 1, "activityType": "run"}', null, null, 'active'),
  ('b0000000-0000-4000-8000-000000000003', '第一次健走', '第一次完成一筆健走紀錄',
    '/badges/badge-first-walk.svg', 'count',
    '{"metric": "activity_count", "threshold": 1, "activityType": "walk"}', null, null, 'active'),
  ('b0000000-0000-4000-8000-000000000004', '第一次騎車', '第一次完成一筆自行車紀錄',
    '/badges/badge-first-ride.svg', 'count',
    '{"metric": "activity_count", "threshold": 1, "activityType": "ride"}', null, null, 'active'),
  ('b0000000-0000-4000-8000-000000000005', '跑步 100 公里', '累計跑步達 100 公里',
    '/badges/badge-run-100km.svg', 'count',
    '{"metric": "distance", "threshold": 100, "activityType": "run"}', null, null, 'active'),
  ('b0000000-0000-4000-8000-000000000006', '累計 300 大卡', '累計消耗 300 大卡',
    '/badges/badge-calories-300.svg', 'count',
    '{"metric": "kcal", "threshold": 300}', null, null, 'active'),
  ('b0000000-0000-4000-8000-000000000007', '累計運動 10 小時', '累計運動時間達 10 小時',
    '/badges/badge-hours-10.svg', 'count',
    '{"metric": "duration", "threshold": 600}', null, null, 'active'),
  ('b0000000-0000-4000-8000-000000000008', '累積一萬公尺', '累計運動距離達 10,000 公尺',
    '/badges/badge-steps-10000.svg', 'count',
    '{"metric": "distance", "threshold": 10}', null, null, 'active'),
  ('b0000000-0000-4000-8000-000000000009', '連續達成一週', '連續 1 週有運動紀錄（週一到週日至少 1 天）',
    '/badges/badge-active-days-7.svg', 'streak',
    '{"metric": "active_weeks", "threshold": 1}', null, null, 'active'),
  ('b0000000-0000-4000-8000-000000000010', '2026 聖誕節', '在 2026.12.25 紀錄一筆運動',
    '/badges/badge-christmas.svg', 'limited',
    '{"metric": "activity_count", "threshold": 1}',
    '2026-12-25 00:00:00+08', '2026-12-26 00:00:00+08', 'active'),
  ('b0000000-0000-4000-8000-000000000011', '2027 元旦', '在 2027.01.01 紀錄一筆運動',
    '/badges/badge-new-year-2027.svg', 'limited',
    '{"metric": "activity_count", "threshold": 1}',
    '2027-01-01 00:00:00+08', '2027-01-02 00:00:00+08', 'active')
on conflict (id) do nothing;
