import { z } from 'zod';

// 定位畫面的結果，帶到選擇運動頁與計時頁的路由 state：
// off 只計時、stable 訊號穩定。沒帶（精度不足仍要開始）就當訊號不穩，仍用 GPS 紀錄。
// resumeId：App 重新開啟時恢復手機暫存中的紀錄（NFR-REC-04）
export const gpsStateSchema = z.object({
  gps: z.enum(['off', 'stable']),
  resumeId: z.string().optional(),
});

export type GpsState = z.infer<typeof gpsStateSchema>;
