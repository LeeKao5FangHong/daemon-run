// 荷包蛋的運動獎勵與每週目標獎勵（07-character/coins.md FR-COIN-01..05、22、23、28、29，NFR-COIN-01、02）。
// 判斷與發放都在資料庫函式 grant_activity_coins（同一個交易、每天每種最多一筆、每週目標獎勵每週一筆）；
// 這裡只負責呼叫。
// 只在新增紀錄時呼叫，編修不呼叫（FR-COIN-07）。
import type { SupabaseClient } from '@supabase/supabase-js';

import { noCoinReward, type CoinReward } from '../../../src/types/api/character.ts';

/**
 * 依當天（含這筆）的移動時間合計發放運動獎勵與目標獎勵，依那一週有運動的天數發放每週目標獎勵，
 * 回傳這次真的發放的項目。
 * 紀錄已經存好，發放失敗只記錄，不讓新增紀錄失敗；當天之後新增的紀錄還會再判斷一次。
 */
export async function grantActivityCoins(
  admin: SupabaseClient,
  userId: string,
  activityId: string,
): Promise<CoinReward> {
  const { data, error } = await admin.rpc('grant_activity_coins', {
    p_user_id: userId,
    p_activity_id: activityId,
  });
  if (error) {
    console.error('grant_activity_coins failed', error.message);
    return noCoinReward;
  }
  return data as CoinReward;
}
