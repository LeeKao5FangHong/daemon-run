// 標籤：搜尋、建立、刪除（FR-REC-15、FR-EDIT-12）。讀取用使用者 token（RLS 只看得到本人的標籤），
// 寫入用 service role 並限定在 userId（前端角色沒有寫入權限）。
// 見 64-align-member-api design.md「標籤端點：建立時同名就回傳既有標籤」。
import type { SupabaseClient } from '@supabase/supabase-js';

import { EndpointError } from '../../_shared/errors.ts';
import type { Tag } from '../../../../src/types/api/activities.ts';

/** like 的萬用字元跳脫，使用者輸入的 \、% 與 _ 當成一般字元 */
const escapeLike = (text: string) => text.replace(/[\\%_]/g, (char) => `\\${char}`);

type TagWithUse = Tag & {
  created_at: string;
  activity_tags: { activity: { started_at: string; deleted_at: string | null } | null }[] | null;
};

/** 標籤最近一次用在哪筆紀錄上（以那筆紀錄的開始時間計，已刪除的紀錄不算）；沒用過回 null */
function lastUsedAt(tag: TagWithUse): number | null {
  const times = (tag.activity_tags ?? [])
    .flatMap((link) => (link.activity && link.activity.deleted_at === null ? [link.activity] : []))
    .map((activity) => Date.parse(activity.started_at));
  return times.length > 0 ? Math.max(...times) : null;
}

/** 最近使用的在前；沒用過的排在後面，依建立時間新的在前，最後依名稱 */
export function sortByRecentUse(tags: TagWithUse[]): Tag[] {
  return tags
    .map((tag) => ({ tag, used: lastUsedAt(tag), created: Date.parse(tag.created_at) }))
    .toSorted((a, b) => {
      if (a.used !== b.used) return (b.used ?? -Infinity) - (a.used ?? -Infinity);
      if (a.created !== b.created) return b.created - a.created;
      return a.tag.name.localeCompare(b.tag.name);
    })
    .map(({ tag }) => ({ id: tag.id, name: tag.name }));
}

/** 列出本人的標籤，最近使用的在前；q 不分英文大小寫、包含即符合 */
export async function listTags(db: SupabaseClient, q?: string): Promise<{ items: Tag[] }> {
  let query = db
    .from('tags')
    .select('id, name, created_at, activity_tags(activity:activities(started_at, deleted_at))');
  const text = q?.trim();
  if (text) query = query.ilike('name', `%${escapeLike(text)}%`);
  const { data, error } = await query.returns<TagWithUse[]>();
  if (error) throw error;
  return { items: sortByRecentUse(data) };
}

/**
 * 建立標籤：已有同名（不分英文大小寫、去掉前後空白）時回傳既有標籤（created 為 false），不另建。
 * 唯一索引 (user_id, lower(name)) 擋下重複；新增撞到時改查既有的，兩個請求同時建立同名標籤也只會有一個。
 */
export async function createTag(
  admin: SupabaseClient,
  userId: string,
  name: string,
): Promise<{ tag: Tag; created: boolean }> {
  const { data, error } = await admin
    .from('tags')
    .insert({ user_id: userId, name })
    .select('id, name')
    .single<Tag>();
  if (!error) return { tag: data, created: true };
  // 23505：同名標籤已存在
  if (error.code !== '23505') throw error;

  const { data: existing, error: findError } = await admin
    .from('tags')
    .select('id, name')
    .eq('user_id', userId)
    .ilike('name', escapeLike(name))
    .single<Tag>();
  if (findError) throw findError;
  return { tag: existing, created: false };
}

/** 刪除標籤與它的所有對應，紀錄保留（FR-EDIT-12、AC-EDIT-10）；不是本人的標籤回傳 not_found */
export async function deleteTag(admin: SupabaseClient, userId: string, id: string): Promise<void> {
  const { data, error } = await admin
    .from('tags')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
    .select('id');
  if (error) throw error;
  if (data.length === 0) throw new EndpointError('not_found');
}
