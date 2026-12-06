import { zhTW } from '@/locales/zh-TW';

// 顯示用的單位換算與格式化（FR-PROF-04、NFR-COM-10）。
// 內部一律存公制（公尺、秒、m/s、kg），只在顯示時換算；這裡的函式不修改傳入的值。

// 與 01-member/README.md User.unitSystem 相同。#21 合併後改為引用 @/types/enums 的 UnitSystem
type UnitSystem = 'metric' | 'imperial';

const METERS_PER_KM = 1000;
const METERS_PER_MILE = 1609.344;
const KG_PER_LB = 0.45359237;
const SECONDS_PER_HOUR = 3600;

const { units } = zhTW;
// 無資料時顯示「—」，不顯示 0
const EMPTY = zhTW.stat.empty;

type Quantity = number | null | undefined;

function hasValue(value: Quantity): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function withUnit(value: string, unit: string): string {
  return `${value} ${unit}`;
}

export function kgToLb(kg: number): number {
  return kg / KG_PER_LB;
}

export function lbToKg(lb: number): number {
  return lb * KG_PER_LB;
}

/** 距離：小數 2 位，例如 5000 m → 公制「5.00 km」、英制「3.11 mi」 */
export function formatDistance(distanceM: Quantity, unitSystem: UnitSystem): string {
  if (!hasValue(distanceM)) return EMPTY;
  return unitSystem === 'imperial'
    ? withUnit((distanceM / METERS_PER_MILE).toFixed(2), units.mi)
    : withUnit((distanceM / METERS_PER_KM).toFixed(2), units.km);
}

/** 配速（健走、跑步）：分'秒"，例如 2.7778 m/s → 公制「6'00" /km」、英制「9'39" /mi」 */
export function formatPace(speedMps: Quantity, unitSystem: UnitSystem): string {
  if (!hasValue(speedMps) || speedMps <= 0) return EMPTY;
  const isImperial = unitSystem === 'imperial';
  const metersPerUnit = isImperial ? METERS_PER_MILE : METERS_PER_KM;
  // 先四捨五入到整秒再拆分，避免出現 5'60"
  const totalSec = Math.round(metersPerUnit / speedMps);
  const minutes = Math.floor(totalSec / 60);
  const seconds = String(totalSec % 60).padStart(2, '0');
  return withUnit(`${minutes}'${seconds}"`, isImperial ? units.perMi : units.perKm);
}

/** 速度（自行車）：小數 1 位，例如 5.5556 m/s → 公制「20.0 km/h」、英制「12.4 mph」 */
export function formatSpeed(speedMps: Quantity, unitSystem: UnitSystem): string {
  if (!hasValue(speedMps) || speedMps <= 0) return EMPTY;
  const metersPerHour = speedMps * SECONDS_PER_HOUR;
  return unitSystem === 'imperial'
    ? withUnit((metersPerHour / METERS_PER_MILE).toFixed(1), units.milesPerHour)
    : withUnit((metersPerHour / METERS_PER_KM).toFixed(1), units.kmPerHour);
}

/** 體重：小數 1 位，例如 60 kg → 公制「60.0 kg」、英制「132.3 lb」 */
export function formatWeight(weightKg: Quantity, unitSystem: UnitSystem): string {
  if (!hasValue(weightKg)) return EMPTY;
  return unitSystem === 'imperial'
    ? withUnit(kgToLb(weightKg).toFixed(1), units.lb)
    : withUnit(weightKg.toFixed(1), units.kg);
}
