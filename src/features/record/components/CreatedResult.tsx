import { Navigate } from 'react-router';

import { useActivity } from '@/features/history';
import type { BrokenRecord, PreviousRecords } from '@/types/api/activities';
import type { CoinReward } from '@/types/api/character';

import { WorkoutResult } from './WorkoutResult';

// 計時後建立的紀錄接到完成冒險畫面，內容照那筆紀錄
export function CreatedResult({
  id,
  badgeIds,
  brokenRecords,
  previousRecords,
  coins,
}: {
  id: string;
  badgeIds?: string[];
  brokenRecords?: BrokenRecord[];
  previousRecords?: PreviousRecords;
  coins?: CoinReward;
}) {
  const { data, isError } = useActivity(id);
  // 讀不到剛建立的紀錄（例如重新整理後）就回列表看
  if (isError) return <Navigate to="/history" replace />;
  if (!data) return <div className="fixed inset-0 z-30 bg-sky-morning" />;

  return (
    <WorkoutResult
      activityType={data.type}
      startedAt={data.startedAt}
      endedAt={data.endedAt}
      durationSec={Math.round((data.endedAt - data.startedAt) / 1000)}
      distanceM={data.distanceM}
      kcal={data.kcal}
      earnedBadgeIds={badgeIds}
      brokenRecords={brokenRecords}
      previousRecords={previousRecords}
      coins={coins}
    />
  );
}
