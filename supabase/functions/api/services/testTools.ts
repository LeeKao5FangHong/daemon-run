// 開發、驗證環境的測試工具（見 routes/testTools.ts）。
// 都用 service role 寫入、條件限制在 userId；只改本人的資料。
import type { SupabaseClient } from '@supabase/supabase-js';

import { localDateOf } from '../../_shared/time.ts';

/** 刪掉這位使用者的所有徽章取得紀錄與進度；user_badges 讀取有 RLS，刪除用 service role，條件限制在 userId */
export async function clearMyBadges(admin: SupabaseClient, userId: string): Promise<void> {
  const { error } = await admin.from('user_badges').delete().eq('user_id', userId);
  if (error) throw error;
}

export interface GrantedOutfit {
  kind: 'accessory' | 'color';
  id: string;
  name: string;
}

/** 隨機送一件還沒擁有的配件或特殊顏色（預設色不算）；都已擁有時回傳 null */
export async function grantTestOutfit(
  admin: SupabaseClient,
  userId: string,
): Promise<GrantedOutfit | null> {
  const [accessories, colors, ownedAccessories, ownedColors] = await Promise.all([
    admin.from('accessories').select('id, name').eq('status', 'active'),
    admin.from('character_colors').select('id, name').eq('status', 'active').eq('acquire', 'goal'),
    admin.from('user_accessories').select('accessory_id').eq('user_id', userId),
    admin.from('user_colors').select('color_id').eq('user_id', userId),
  ]);
  for (const result of [accessories, colors, ownedAccessories, ownedColors]) {
    if (result.error) throw result.error;
  }
  const hadAccessory = new Set((ownedAccessories.data ?? []).map((row) => row.accessory_id));
  const hadColor = new Set((ownedColors.data ?? []).map((row) => row.color_id));
  const candidates: GrantedOutfit[] = [
    ...(accessories.data ?? [])
      .filter((row) => !hadAccessory.has(row.id))
      .map((row) => ({
        kind: 'accessory' as const,
        id: row.id as string,
        name: row.name as string,
      })),
    ...(colors.data ?? [])
      .filter((row) => !hadColor.has(row.id))
      .map((row) => ({ kind: 'color' as const, id: row.id as string, name: row.name as string })),
  ];
  if (candidates.length === 0) return null;
  const picked = candidates[Math.floor(Math.random() * candidates.length)]!;
  const { error } =
    picked.kind === 'accessory'
      ? await admin
          .from('user_accessories')
          .insert({ user_id: userId, accessory_id: picked.id, source: 'unlock' })
      : await admin
          .from('user_colors')
          .insert({ user_id: userId, color_id: picked.id, source: 'unlock' });
  if (error) throw error;
  return picked;
}

/** 清除所有已擁有的配件與特殊顏色，造型回到預設（沒有造型那一列就是預設色、不佩戴）；荷包蛋與流水不動 */
export async function clearTestOutfits(admin: SupabaseClient, userId: string): Promise<void> {
  // 造型引用到擁有的物品，先刪造型
  for (const table of ['character_looks', 'user_accessories', 'user_colors']) {
    const { error } = await admin.from(table).delete().eq('user_id', userId);
    if (error) throw error;
  }
}

async function timezoneOf(admin: SupabaseClient, userId: string): Promise<string> {
  const { data, error } = await admin
    .from('profiles')
    .select('timezone')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return (data?.timezone as string | undefined) ?? 'Asia/Taipei';
}

/** 清掉今天（依個人資料的時區）的荷包蛋發放紀錄，之後新增紀錄可以再領一次每日獎勵；餘額不扣回 */
export async function resetTodayCoinGrants(admin: SupabaseClient, userId: string): Promise<void> {
  const today = localDateOf(Date.now(), await timezoneOf(admin, userId));
  const { error } = await admin
    .from('coin_grants')
    .delete()
    .eq('user_id', userId)
    .eq('local_date', today);
  if (error) throw error;
}

/**
 * 清除目標與生效紀錄：每日目標回到未設定、每週目標回到預設 1，並刪掉兩份變更紀錄，
 * 下次設定就是「第一次設定」，立即生效。先改個人資料（觸發器會寫變更紀錄）再刪紀錄。
 */
export async function clearGoalChanges(admin: SupabaseClient, userId: string): Promise<void> {
  const profile = await admin
    .from('profiles')
    .update({ daily_goal_minutes: null, weekly_goal_count: 1 })
    .eq('id', userId);
  if (profile.error) throw profile.error;
  for (const table of ['daily_goal_changes', 'weekly_goal_changes']) {
    const { error } = await admin.from(table).delete().eq('user_id', userId);
    if (error) throw error;
  }
}

/**
 * 讓還沒生效的目標立即生效：把最後一筆「明天、下週一」的變更改成今天、本週一生效（同一天原有的那筆被取代）。
 * 沒有待生效的目標就不動。
 */
export async function applyPendingGoals(admin: SupabaseClient, userId: string): Promise<void> {
  const timeZone = await timezoneOf(admin, userId);
  const today = localDateOf(Date.now(), timeZone);
  const monday = await admin.rpc('weekly_goal_week_start', {
    p_timezone: timeZone,
    p_at: new Date().toISOString(),
  });
  if (monday.error) throw monday.error;

  const daily = await admin
    .from('daily_goal_changes')
    .select('daily_goal_minutes, effective_from')
    .eq('user_id', userId)
    .order('effective_from', { ascending: false })
    .limit(1);
  if (daily.error) throw daily.error;
  const dailyRow = daily.data?.[0];
  if (dailyRow && dailyRow.effective_from > today) {
    const removed = await admin
      .from('daily_goal_changes')
      .delete()
      .eq('user_id', userId)
      .gte('effective_from', today);
    if (removed.error) throw removed.error;
    const added = await admin.from('daily_goal_changes').insert({
      user_id: userId,
      daily_goal_minutes: dailyRow.daily_goal_minutes,
      effective_from: today,
    });
    if (added.error) throw added.error;
  }

  const weekly = await admin
    .from('weekly_goal_changes')
    .select('weekly_goal_count, effective_week_start')
    .eq('user_id', userId)
    .order('effective_week_start', { ascending: false })
    .limit(1);
  if (weekly.error) throw weekly.error;
  const weeklyRow = weekly.data?.[0];
  const thisMonday = monday.data as string;
  if (weeklyRow && weeklyRow.effective_week_start > thisMonday) {
    const removed = await admin
      .from('weekly_goal_changes')
      .delete()
      .eq('user_id', userId)
      .gte('effective_week_start', thisMonday);
    if (removed.error) throw removed.error;
    const added = await admin.from('weekly_goal_changes').insert({
      user_id: userId,
      weekly_goal_count: weeklyRow.weekly_goal_count,
      effective_week_start: thisMonday,
    });
    if (added.error) throw added.error;
  }
}

/** 清掉本人送出的所有催運動紀錄，今天可以再催同一位好友（一天一次的限制重置）；對方還沒顯示的提醒也一併刪掉 */
export async function resetSentNudges(admin: SupabaseClient, userId: string): Promise<void> {
  const { error } = await admin.from('friend_nudges').delete().eq('from_user_id', userId);
  if (error) throw error;
}

/** 測試用：直接加荷包蛋並記一筆流水（reason 為 adjust，ref_id 為 test）；沒有錢包那一列就建立 */
export async function grantTestCoins(
  admin: SupabaseClient,
  userId: string,
  amount: number,
): Promise<void> {
  const wallet = await admin
    .from('wallets')
    .select('coin_balance, gem_balance')
    .eq('user_id', userId)
    .maybeSingle();
  if (wallet.error) throw wallet.error;
  const coinBalance = ((wallet.data?.coin_balance as number | undefined) ?? 0) + amount;
  const gemBalance = (wallet.data?.gem_balance as number | undefined) ?? 0;
  const saved = await admin.from('wallets').upsert(
    {
      user_id: userId,
      coin_balance: coinBalance,
      gem_balance: gemBalance,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );
  if (saved.error) throw saved.error;
  const ledger = await admin.from('wallet_ledger').insert({
    user_id: userId,
    currency: 'coin',
    delta: amount,
    reason: 'adjust',
    ref_id: 'test',
    balance_after: coinBalance,
  });
  if (ledger.error) throw ledger.error;
}
