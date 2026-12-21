import { afterEach, describe, expect, it, vi } from 'vitest';

import { activityApi } from './api';
import {
  DEMO_ACTIVITY_ID,
  isTourDemoOn,
  startTourDemo,
  stopTourDemo,
  tourAwareApi,
} from './tourDemo';
import type { GetActivitiesParams } from './types';

const PARAMS: GetActivitiesParams = {
  keyword: '',
  types: [],
  tagIds: [],
  moods: [],
  includeHidden: false,
  minDistanceM: null,
  maxDistanceM: null,
  fromDay: null,
  toDay: null,
  sort: 'default',
  cursor: null,
};

afterEach(() => {
  stopTourDemo();
  vi.restoreAllMocks();
});

describe('導覽用的範例紀錄', () => {
  it('沒有開啟時不動列表', async () => {
    vi.spyOn(activityApi, 'getActivities').mockResolvedValue({ items: [], nextCursor: null });

    expect((await tourAwareApi.getActivities(PARAMS)).items).toEqual([]);
    expect(isTourDemoOn()).toBe(false);
  });

  it('開啟後排在第一筆，隱藏時不顯示，除非顯示已隱藏', async () => {
    vi.spyOn(activityApi, 'getActivities').mockResolvedValue({ items: [], nextCursor: null });
    startTourDemo();

    expect((await tourAwareApi.getActivities(PARAMS)).items.map((item) => item.id)).toEqual([
      DEMO_ACTIVITY_ID,
    ]);
    await tourAwareApi.setHidden(DEMO_ACTIVITY_ID, true, 1);
    expect((await tourAwareApi.getActivities(PARAMS)).items).toEqual([]);
    expect(
      (await tourAwareApi.getActivities({ ...PARAMS, includeHidden: true })).items,
    ).toHaveLength(1);
    const detail = await tourAwareApi.getActivity(DEMO_ACTIVITY_ID);
    expect(detail.isHidden).toBe(true);
    expect(detail.edits[0].changes).toEqual([{ field: 'hidden', before: false, after: true }]);
  });

  it('刪除後移到最近刪除，還原後回到列表，不呼叫後端', async () => {
    const remove = vi.spyOn(activityApi, 'deleteActivities');
    const restore = vi.spyOn(activityApi, 'restoreActivities');
    vi.spyOn(activityApi, 'getActivities').mockResolvedValue({ items: [], nextCursor: null });
    startTourDemo();

    await tourAwareApi.deleteActivities([DEMO_ACTIVITY_ID]);
    expect((await tourAwareApi.getActivities(PARAMS)).items).toEqual([]);
    const [deleted] = (await tourAwareApi.getActivities({ ...PARAMS, deleted: true })).items;
    expect(deleted).toMatchObject({ id: DEMO_ACTIVITY_ID, remainingDays: 30 });

    await tourAwareApi.restoreActivities([DEMO_ACTIVITY_ID]);
    expect((await tourAwareApi.getActivities(PARAMS)).items).toHaveLength(1);
    expect(remove).not.toHaveBeenCalled();
    expect(restore).not.toHaveBeenCalled();
  });

  it('別的紀錄照樣交給後端', async () => {
    const remove = vi.spyOn(activityApi, 'deleteActivities').mockResolvedValue();
    startTourDemo();

    await tourAwareApi.deleteActivities([DEMO_ACTIVITY_ID, 'real-1']);

    expect(remove).toHaveBeenCalledWith(['real-1']);
  });
});
