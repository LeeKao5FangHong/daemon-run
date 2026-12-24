// 開發、驗證環境的測試工具（見 routes/testTools.ts）。
import type { SupabaseClient } from '@supabase/supabase-js';

/** 刪掉這位使用者的所有徽章取得紀錄與進度；user_badges 讀取有 RLS，刪除用 service role，條件限制在 userId */
export async function clearMyBadges(admin: SupabaseClient, userId: string): Promise<void> {
  const { error } = await admin.from('user_badges').delete().eq('user_id', userId);
  if (error) throw error;
}
