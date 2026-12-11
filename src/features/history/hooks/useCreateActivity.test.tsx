import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { activityApi } from '../api';
import { trendKeys } from '../queryKeys';
import type { NewActivity } from '../types';
import { useCreateActivity } from './useCreateActivity';

describe('useCreateActivity', () => {
  it('新增紀錄後讓趨勢資料過期', async () => {
    vi.spyOn(activityApi, 'createActivity').mockResolvedValue({} as never);
    const client = new QueryClient();
    client.setQueryData(trendKeys.personalRecords, {});
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(() => useCreateActivity(), { wrapper });
    await result.current.mutateAsync({} as NewActivity);

    expect(client.getQueryState(trendKeys.personalRecords)?.isInvalidated).toBe(true);
    vi.restoreAllMocks();
  });
});
