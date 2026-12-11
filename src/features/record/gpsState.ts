import { z } from 'zod';

// 定位畫面的結果，帶到選擇運動頁與計時頁的路由 state：
// off 只計時、stable 訊號穩定。沒帶（精度不足仍要開始）就當訊號不穩
export const gpsStateSchema = z.object({ gps: z.enum(['off', 'stable']) });

export type GpsState = z.infer<typeof gpsStateSchema>;
