import { useMemo } from 'react';

import { formatDateTime, getBrowserTimeZone } from '@/lib/timezone';
import { formatDistance, formatPace, formatSpeed, formatWeight } from '@/lib/units';
import type { UnitSystem } from '@/types/enums';

import { useProfile } from './useProfile';

type Quantity = number | null | undefined;

// 帶入使用者單位與時區的格式化函式（FR-PROF-04、NFR-COM-10）。
// 個人資料還沒載入時用公制與瀏覽器時區，畫面不用等待
export function useUnits() {
  const { profile } = useProfile();
  const unitSystem: UnitSystem = profile?.unitSystem ?? 'metric';
  const timezone = profile?.timezone ?? getBrowserTimeZone();

  return useMemo(
    () => ({
      unitSystem,
      timezone,
      formatDistance: (distanceM: Quantity) => formatDistance(distanceM, unitSystem),
      formatPace: (speedMps: Quantity) => formatPace(speedMps, unitSystem),
      formatSpeed: (speedMps: Quantity) => formatSpeed(speedMps, unitSystem),
      formatWeight: (weightKg: Quantity) => formatWeight(weightKg, unitSystem),
      formatDateTime: (epochMs: number) => formatDateTime(epochMs, timezone),
    }),
    [unitSystem, timezone],
  );
}
