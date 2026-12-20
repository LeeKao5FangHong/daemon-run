import type { ActivityType } from '@/types/activity';

import type { GeoFix } from './geo/locationSource';
import { distanceBetween, roundFix } from './liveTrack';

// 只給開發用的「＋10 分鐘」鈕：多出的時間要配上對應的距離，否則配速會是「十分鐘只走幾公尺」的誇張數值
const TEST_SPEED_MPS: Record<ActivityType, number> = { walk: 1.4, run: 2.8, ride: 5 };
const STEP_MS = 10_000;
const METERS_PER_LAT_DEG = 111_195;

// 在第一個定位點之前補一段由南往北、以該運動一般速度前進的軌跡
export function testLead(first: GeoFix, ms: number, activityType: ActivityType) {
  const speedMps = TEST_SPEED_MPS[activityType];
  const points = Array.from({ length: ms / STEP_MS }, (_, index) => {
    const beforeMs = ms - index * STEP_MS;
    return roundFix({
      ...first,
      t: first.t - beforeMs,
      lat: first.lat - (speedMps * (beforeMs / 1000)) / METERS_PER_LAT_DEG,
      hAccM: 5,
      speedMps,
    });
  });
  const distanceM = points.reduce(
    (sum, point, index) => sum + distanceBetween(point, points[index + 1] ?? first),
    0,
  );
  return { points, distanceM };
}
