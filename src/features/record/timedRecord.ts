import { z } from 'zod';

import { activityTypeSchema } from '@/types/enums';

// 計時頁帶到手動輸入頁（/record/new）的內容，放在路由 state，不進網址
export const timedRecordSchema = z.object({
  activityType: activityTypeSchema,
  startedAt: z.number().int().positive(),
  durationSec: z.number().int().nonnegative(),
  // GPS 紀錄結束後帶來的量測值：表單只能看，按建立時才上傳暫存的軌跡
  gps: z
    .object({
      draftId: z.string(),
      endedAt: z.number().int().positive(),
      distanceM: z.number().nonnegative(),
      ascentM: z.number().nonnegative().nullable(),
    })
    .optional(),
});

export type TimedRecord = z.infer<typeof timedRecordSchema>;
