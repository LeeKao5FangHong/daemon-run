// 角色與商店的 E2E 輔助：準備荷包蛋與擁有的物品，讀出後端的錢包、擁有與造型。
// 錢包與擁有只能經由資料庫函式寫入，測試用 service role 準備初始值（同 supabase/tests/character.test.ts）
import { createAdminClient } from '../../supabase/tests/helpers/testUser.ts';

/** 直接設定測試帳號的荷包蛋餘額；不寫流水 */
export async function setCoins(userId: string, coins: number) {
  const { error } = await createAdminClient()
    .from('wallets')
    .upsert({ user_id: userId, coin_balance: coins, gem_balance: 0 });
  if (error) throw error;
}

/** 讀出測試帳號目前的荷包蛋餘額（沒有錢包列時為 0） */
export async function coinBalanceOf(userId: string): Promise<number> {
  const { data, error } = await createAdminClient()
    .from('wallets')
    .select('coin_balance')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return (data?.coin_balance as number | undefined) ?? 0;
}

/** 讓測試帳號直接擁有配件與顏色（同購買後的狀態），不扣荷包蛋 */
export async function ownItems(
  userId: string,
  { accessories = [], colors = [] }: { accessories?: string[]; colors?: string[] },
) {
  const admin = createAdminClient();
  if (accessories.length > 0) {
    const { error } = await admin
      .from('user_accessories')
      .insert(accessories.map((id) => ({ user_id: userId, accessory_id: id, source: 'purchase' })));
    if (error) throw error;
  }
  if (colors.length > 0) {
    const { error } = await admin
      .from('user_colors')
      .insert(colors.map((id) => ({ user_id: userId, color_id: id, source: 'purchase' })));
    if (error) throw error;
  }
}

/** 測試帳號擁有的配件 id */
export async function ownedAccessoriesOf(userId: string): Promise<string[]> {
  const { data, error } = await createAdminClient()
    .from('user_accessories')
    .select('accessory_id')
    .eq('user_id', userId);
  if (error) throw error;
  return data.map((row) => row.accessory_id as string);
}

export interface StoredLook {
  color_id: string;
  face_id: string | null;
  hat_id: string | null;
  accessory_id: string | null;
}

/** 測試帳號在後端存的造型（沒有造型列時為 null：預設色、三類都不佩戴） */
export async function lookOf(userId: string): Promise<StoredLook | null> {
  const { data, error } = await createAdminClient()
    .from('character_looks')
    .select('color_id, face_id, hat_id, accessory_id')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data as StoredLook | null;
}
