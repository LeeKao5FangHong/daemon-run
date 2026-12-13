// 一次性全量重算的執行入口（29-kcal-effort-compute 任務 5.4）。會改動目標專案的資料，執行前先確認目標。
//
//   node supabase/scripts/runRecomputeAll.ts --env .env.test.local --confirm <project-ref>
//
// --env：含 SUPABASE_URL、SUPABASE_SERVICE_ROLE_KEY 的檔案。
// --confirm：目標專案的 ref，必須與 SUPABASE_URL 相符才會執行，避免連錯專案。
// 只重算未隱藏、未刪除的紀錄（get_compute_context 的範圍）；隱藏中的紀錄在取消隱藏時才會重算。
import { createClient } from '@supabase/supabase-js';

import {
  getComputeContext,
  saveActivityResults,
  trackLoader,
} from '../functions/_shared/activityStore.ts';
import { recomputeAll, type UserDay } from './recomputeAll.ts';

function argument(name: string): string {
  const index = process.argv.indexOf(`--${name}`);
  const value = index >= 0 ? process.argv[index + 1] : undefined;
  if (!value) throw new Error(`缺少 --${name}`);
  return value;
}

process.loadEnvFile(argument('env'));
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error('env 檔缺少 SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY');
const ref = new URL(url).hostname.split('.')[0];
if (ref !== argument('confirm')) {
  throw new Error(`--confirm 與 SUPABASE_URL 的專案 ${ref} 不符，未執行`);
}

const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const PAGE = 1000;

async function listDays(): Promise<UserDay[]> {
  const days: UserDay[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await admin
      .from('activities')
      .select('user_id, local_date')
      .is('deleted_at', null)
      .eq('hidden', false)
      .neq('status', 'recording')
      .order('user_id')
      .order('local_date')
      .range(from, from + PAGE - 1);
    if (error) throw error;
    days.push(...data.map((row) => ({ userId: row.user_id, localDate: row.local_date })));
    if (data.length < PAGE) return days;
  }
}

const report = await recomputeAll({
  listDays,
  loadContext: (day) => getComputeContext(admin, day.userId, day.localDate),
  loadTrack: (userId) => trackLoader(admin, userId),
  save: async (day, results) => {
    await saveActivityResults(admin, {
      userId: day.userId,
      results,
      refreshDates: [day.localDate],
    });
  },
});

process.stdout.write(
  `專案 ${ref}：重算 ${report.days} 天、${report.activities} 筆紀錄；跳過 ${report.skipped.length} 天\n`,
);
for (const day of report.skipped) {
  process.stdout.write(`  跳過 ${day.userId} ${day.localDate}：${day.reason}\n`);
}
