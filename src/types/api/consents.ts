// /api/v1/me/consents 的請求與回應（FR-CONS-04、09）。前後端共用。
import { z } from 'zod';

import { legalDocumentSchema } from '../legal.ts';

export const consentInputSchema = z.object({
  document: legalDocumentSchema,
  version: z.iso.date().describe('使用者看到的版本；不是目前版本時回傳 terms_outdated'),
});
export type ConsentInput = z.infer<typeof consentInputSchema>;

export const agreeRequestSchema = z.object({
  consents: z.array(consentInputSchema).min(1).max(3),
});
export type AgreeRequest = z.infer<typeof agreeRequestSchema>;

export const pendingConsentsSchema = z
  .array(legalDocumentSchema)
  .describe('還需要同意的條款（FR-CONS-08）；空陣列表示都同意過了');

export const agreeResponseSchema = z.object({ pendingConsents: pendingConsentsSchema });
export type AgreeResponse = z.infer<typeof agreeResponseSchema>;
