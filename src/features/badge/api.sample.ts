import badgeCalories from '@/assets/badges/badge-calories-300.svg';
import badgeChristmas from '@/assets/badges/badge-christmas.svg';
import unknownIcon from '@/assets/badges/badge-unknown.svg';
import badgeActiveDays from '@/assets/badges/badge-active-days-7.svg';
import badgeFirstRecord from '@/assets/badges/badge-first-record.svg';
import badgeFirstRide from '@/assets/badges/badge-first-ride.svg';
import badgeFirstRun from '@/assets/badges/badge-first-run.svg';
import badgeFirstWalk from '@/assets/badges/badge-first-walk.svg';
import badgeHours from '@/assets/badges/badge-hours-10.svg';
import badgeCollection5 from '@/assets/badges/badge-collection-5.svg';
import badgeCollection10 from '@/assets/badges/badge-collection-10.svg';
import badgeNewYear from '@/assets/badges/badge-new-year-2027.svg';
import badgeSteps from '@/assets/badges/badge-steps-10000.svg';

import type { BadgeApi } from './api';
import type { Badge } from './types';

// 暫定清單：MVP 徽章清單（名稱、門檻）規格還沒定，等決定後替換（38-badge-list-and-grant design 的 Open questions）。
// 名稱、門檻與進度都是示範用的暫定值，不是正式的徽章規則
const SAMPLE_BADGES: Badge[] = [
  {
    id: 'first-record',
    name: '第一次紀錄',
    description: '第一次完成一筆紀錄',
    iconUrl: badgeFirstRecord,
    category: 'count',
    group: 'record',
    earnedAt: Date.parse('2026-12-05T02:00:00Z'),
    progress: 1,
    target: 1,
    unit: 'times',
  },
  {
    id: 'first-run',
    name: '第一次跑步',
    description: '第一次完成一筆跑步紀錄',
    iconUrl: badgeFirstRun,
    category: 'count',
    group: 'sport',
    earnedAt: Date.parse('2026-12-06T10:30:00Z'),
    progress: 1,
    target: 1,
    unit: 'times',
  },
  {
    id: 'first-walk',
    name: '第一次健走',
    description: '第一次完成一筆健走紀錄',
    iconUrl: badgeFirstWalk,
    category: 'count',
    group: 'sport',
    earnedAt: null,
    progress: 0,
    target: 1,
    unit: 'times',
  },
  {
    id: 'first-ride',
    name: '第一次騎車',
    description: '第一次完成一筆自行車紀錄',
    iconUrl: badgeFirstRide,
    category: 'count',
    group: 'sport',
    earnedAt: null,
    progress: 0,
    target: 1,
    unit: 'times',
  },
  {
    id: 'run-100km',
    name: '跑步 100 公里',
    description: '累計跑步達 100 公里',
    // 規格要求的徽章，但資料夾裡還沒有圖示，先用 unknown 徽章
    iconUrl: unknownIcon,
    category: 'count',
    group: 'sport',
    earnedAt: null,
    progress: 98,
    target: 100,
    unit: 'km',
  },
  {
    id: 'calories-300',
    name: '累計 300 大卡',
    description: '累計消耗 300 大卡',
    iconUrl: badgeCalories,
    category: 'count',
    group: 'sport',
    earnedAt: null,
    progress: 186,
    target: 300,
    unit: 'kcal',
  },
  {
    id: 'hours-10',
    name: '累計運動 10 小時',
    description: '累計運動時間達 10 小時',
    iconUrl: badgeHours,
    category: 'count',
    group: 'sport',
    earnedAt: null,
    progress: 330,
    target: 600,
    unit: 'min',
  },
  {
    id: 'steps-10000',
    name: '累計 1 萬步',
    description: '累計步數達 10,000 步',
    iconUrl: badgeSteps,
    category: 'count',
    group: 'sport',
    earnedAt: null,
    progress: 6200,
    target: 10000,
    unit: 'steps',
  },
  {
    id: 'collection-5',
    name: '收集 5 枚徽章',
    description: '累計取得 5 枚徽章',
    iconUrl: badgeCollection5,
    category: 'count',
    group: 'record',
    earnedAt: null,
    progress: 2,
    target: 5,
    unit: 'badges',
  },
  {
    id: 'collection-10',
    name: '收集 10 枚徽章',
    description: '累計取得 10 枚徽章',
    iconUrl: badgeCollection10,
    category: 'count',
    group: 'record',
    earnedAt: null,
    progress: 2,
    target: 10,
    unit: 'badges',
  },
  {
    id: 'streak-7-days',
    name: '七日連續達成目標',
    description: '連續 7 天完成每日運動目標',
    iconUrl: badgeActiveDays,
    category: 'streak',
    group: 'record',
    earnedAt: null,
    progress: 3,
    target: 7,
    unit: 'days',
  },
  {
    id: 'christmas-2026',
    name: '2026 聖誕節',
    description: '在 2026.12.25 紀錄一筆運動',
    iconUrl: badgeChristmas,
    category: 'limited',
    group: 'other',
    earnedAt: null,
    progress: 0,
    target: 1,
    unit: 'times',
  },
  {
    id: 'new-year-2027',
    name: '2027 元旦',
    description: '在 2027.01.01 紀錄一筆運動',
    iconUrl: badgeNewYear,
    category: 'limited',
    group: 'other',
    earnedAt: null,
    progress: 0,
    target: 1,
    unit: 'times',
  },
];

export const sampleBadgeApi: BadgeApi = {
  getBadges({ q }) {
    const keyword = (q ?? '').trim().toLowerCase();
    const items = keyword
      ? SAMPLE_BADGES.filter((badge) => badge.name.toLowerCase().includes(keyword))
      : SAMPLE_BADGES;
    return Promise.resolve({ items: items.map((badge) => ({ ...badge })) });
  },
};
