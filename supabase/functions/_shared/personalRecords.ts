// 破個人紀錄判斷（FR-TRD-05）。個人紀錄的算法在 internal.personal_records（6.7 migration）。
import type { SupabaseClient } from '@supabase/supabase-js';

import type { ActivityType } from '../../../src/types/enums.ts';

interface RecordValue {
  activityId: string;
  value: number;
}

export interface PersonalRecords {
  longestDistance: RecordValue | null;
  longestDuration: RecordValue | null;
  largestAscent: RecordValue | null;
  /** 跑 5 公里的秒數 */
  fastest5kRun: RecordValue | null;
  currentStreakWeeks: number;
  longestStreakWeeks: number;
}

export type BrokenRecord =
  'longestDistance' | 'longestDuration' | 'largestAscent' | 'fastest5kRun' | 'longestStreak';

export async function getPersonalRecordsFor(
  admin: SupabaseClient,
  userId: string,
): Promise<PersonalRecords> {
  const { data, error } = await admin.rpc('get_personal_records_for', { p_user_id: userId });
  if (error) throw error;
  return data as PersonalRecords;
}

export interface RecordCandidate {
  type: ActivityType;
  elapsedSec: number;
  movingSec: number;
  distanceM: number | null;
  ascentM: number | null;
}

function beats(current: RecordValue | null, value: number | null, lowerIsBetter = false): boolean {
  return (
    current !== null &&
    value !== null &&
    (lowerIsBetter ? value < Number(current.value) : value > Number(current.value))
  );
}

/** 打破的那幾項在這筆之前的數值（原本沒有紀錄的不會被判成破紀錄，所以一定有值） */
export function previousValuesOf(
  before: PersonalRecords,
  broken: BrokenRecord[],
): Partial<Record<BrokenRecord, number>> {
  const values: Partial<Record<BrokenRecord, number>> = {};
  for (const record of broken) {
    const value = record === 'longestStreak' ? before.longestStreakWeeks : before[record]?.value;
    if (value !== undefined) values[record] = Number(value);
  }
  return values;
}

/**
 * 最長持續週數是否因這筆新紀錄而創新高：只有原本已有持續週數、且儲存後更長才算；
 * 連續週數要等紀錄寫入後才算得出來，所以要傳入儲存後的個人紀錄。
 */
export function isStreakRecordBroken(before: PersonalRecords, after: PersonalRecords): boolean {
  return before.longestStreakWeeks > 0 && after.longestStreakWeeks > before.longestStreakWeeks;
}

/**
 * 新紀錄打破了哪些個人紀錄。只有原本已有紀錄、且新紀錄嚴格較好時才算；
 * 第一筆紀錄不算破紀錄。最快 5 公里的換算與 internal.personal_records 相同。
 */
export function findBrokenRecords(
  before: PersonalRecords,
  candidate: RecordCandidate,
): BrokenRecord[] {
  const broken: BrokenRecord[] = [];
  if (beats(before.longestDistance, candidate.distanceM)) broken.push('longestDistance');
  if (beats(before.longestDuration, candidate.elapsedSec)) broken.push('longestDuration');
  if (beats(before.largestAscent, candidate.ascentM)) broken.push('largestAscent');
  if (candidate.type === 'run' && candidate.distanceM !== null && candidate.distanceM >= 5000) {
    const seconds = Math.round((candidate.movingSec * 5000) / candidate.distanceM);
    if (beats(before.fastest5kRun, seconds, true)) broken.push('fastest5kRun');
  }
  return broken;
}
