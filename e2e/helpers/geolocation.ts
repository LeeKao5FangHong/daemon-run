// 用瀏覽器的定位模擬逐點送出位置。只能設定緯度、經度、精度，不能設定高度、速度與時間戳記；
// 長時間、暫停、爬升等案例改用 App 內建的 GPX 重播（#82 完成後加 replayRoute）
import type { BrowserContext } from '@playwright/test';

export interface RoutePoint {
  latitude: number;
  longitude: number;
  /** 公尺；預設 10 */
  accuracy?: number;
}

export interface WalkRouteOptions {
  /** 兩點之間等待的真實時間（毫秒）；預設 1000 */
  intervalMs?: number;
}

/** 允許定位權限後，依序把每個點設為目前位置 */
export async function walkRoute(
  context: BrowserContext,
  points: readonly RoutePoint[],
  { intervalMs = 1000 }: WalkRouteOptions = {},
) {
  await context.grantPermissions(['geolocation']);
  for (const [index, { latitude, longitude, accuracy = 10 }] of points.entries()) {
    if (index > 0) await new Promise((resolve) => setTimeout(resolve, intervalMs));
    await context.setGeolocation({ latitude, longitude, accuracy });
  }
}
