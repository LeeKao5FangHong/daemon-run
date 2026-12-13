import { z } from 'zod';

import { activityTypeSchema } from '@/types/enums';

// 計時頁帶到手動輸入頁（/record/new）的內容，放在路由 state，不進網址
export const timedRecordSchema = z.object({
  activityType: activityTypeSchema,
  startedAt: z.number().int().positive(),
  durationSec: z.number().int().nonnegative(),
});

export type TimedRecord = z.infer<typeof timedRecordSchema>;
