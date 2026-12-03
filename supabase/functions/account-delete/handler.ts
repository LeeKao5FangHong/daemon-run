// 申請刪除帳號（FR-ACC-03）：確認密碼後進入 30 天待刪除期，並登出這個使用者的所有 session。
// 請求：{ password }
// 回應：{ deletionRequestedAt, deletionScheduledAt }（epoch 毫秒；排定刪除日為申請後 30 天）
// 取消刪除由 Postgres function cancel_account_deletion 處理（FR-ACC-04）。
// 通知信與期滿後的永久刪除排程不在本 change。
import { z } from 'zod';

import { EndpointError } from '../_shared/errors.ts';
import { readJson, type RequestContext } from '../_shared/http.ts';

/** FR-ACC-03：待刪除期 30 天 */
export const DELETION_GRACE_MS = 30 * 24 * 60 * 60 * 1000;

export const deleteAccountInputSchema = z.object({ password: z.string().min(1) });

export async function requestAccountDeletion({
  admin,
  userId,
  accessToken,
  verifyPassword,
  request,
}: RequestContext): Promise<{ deletionRequestedAt: number; deletionScheduledAt: number }> {
  const { password } = deleteAccountInputSchema.parse(await readJson(request));
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error || !data.user.email) throw new EndpointError('unauthorized');
  if (!verifyPassword || !(await verifyPassword(data.user.email, password))) {
    throw new EndpointError('invalid_password');
  }

  const requestedAt = Date.now();
  const { data: updated, error: updateError } = await admin
    .from('profiles')
    .update({ deletion_requested_at: new Date(requestedAt).toISOString() })
    .eq('id', userId)
    .select('id');
  if (updateError) throw updateError;
  if (updated.length === 0) throw new EndpointError('not_found');

  // 登出所有裝置（全域撤銷 refresh token 與 session）
  const { error: signOutError } = await admin.auth.admin.signOut(accessToken, 'global');
  if (signOutError) throw signOutError;

  return { deletionRequestedAt: requestedAt, deletionScheduledAt: requestedAt + DELETION_GRACE_MS };
}
