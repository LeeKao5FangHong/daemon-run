// 條款的同意紀錄（FR-CONS-04、08、09）。只由這裡以 service role 新增；沒有修改與刪除。
import type { SupabaseClient } from '@supabase/supabase-js';

import type { ConsentInput } from '../../../../src/types/api/consents.ts';
import {
  currentVersion,
  pendingDocuments,
  type AgreedVersion,
  type LegalDocument,
} from '../../../../src/types/legal.ts';
import { EndpointError } from '../../_shared/errors.ts';

/** 這個使用者還需要同意的條款 */
export async function pendingConsentsOf(
  admin: SupabaseClient,
  userId: string,
): Promise<LegalDocument[]> {
  const { data, error } = await admin
    .from('user_consents')
    .select('document, version')
    .eq('user_id', userId)
    .returns<AgreedVersion[]>();
  if (error) throw error;
  return pendingDocuments(data);
}

/**
 * 記錄同意。任一筆不是目前版本就整個不記錄（FR-CONS-09）：使用者看到的可能是舊內容。
 * 同一版重複送出時保留第一筆，同意時間不變。
 */
export async function recordConsents(
  admin: SupabaseClient,
  userId: string,
  consents: readonly ConsentInput[],
): Promise<void> {
  if (consents.some((item) => item.version !== currentVersion(item.document))) {
    throw new EndpointError('terms_outdated');
  }
  const { error } = await admin.from('user_consents').upsert(
    consents.map(({ document, version }) => ({ user_id: userId, document, version })),
    { onConflict: 'user_id,document,version', ignoreDuplicates: true },
  );
  if (error) throw error;
}
