import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { activityApi, type ActivityDetail } from '@/features/history';
import { getToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { EditRecordForm } from './EditRecordForm';

const START = Date.parse('2026-12-01T00:00:00Z');

function record(overrides: Partial<ActivityDetail> = {}): ActivityDetail {
  return {
    id: 'a1',
    type: 'run',
    title: '晨跑',
    startedAt: START,
    endedAt: START + 1_800_000,
    distanceM: 4803,
    avgSpeedMps: 2.67,
    kcal: 257.6,
    isHidden: false,
    mood: 'happy',
    note: '舊備註',
    tagNames: ['晨跑', '河濱'],
    source: 'manual',
    route: null,
    movingSec: 1800,
    ascentM: null,
    weightKg: 60,
    kcalBreakdown: [],
    segments: [],
    ...overrides,
  };
}

function renderForm(activity = record(), onSaved = vi.fn()) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EditRecordForm activity={activity} onSaved={onSaved} />
    </QueryClientProvider>,
  );
  return onSaved;
}

const { fields } = zhTW.record;
const title = () => screen.getByLabelText(fields.title);
const save = () => screen.getByRole('button', { name: zhTW.record.save });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('編輯紀錄表單', () => {
  it('帶入儲存的資料；按「復原」回到原本的內容', async () => {
    renderForm();
    expect(title()).toHaveValue('晨跑');
    expect(screen.getByLabelText(fields.tags)).toHaveValue('晨跑、河濱');

    await userEvent.type(title(), '改過');
    await userEvent.click(screen.getByRole('button', { name: zhTW.record.restore }));

    expect(title()).toHaveValue('晨跑');
  });

  it('按「儲存」先確認，確認後才更新並提示；沒動的距離維持原值', async () => {
    const update = vi.spyOn(activityApi, 'updateActivity').mockResolvedValue();
    const onSaved = renderForm();
    await userEvent.type(title(), '二');

    await userEvent.click(save());
    expect(update).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog', { name: zhTW.record.confirmSaveTitle });
    await userEvent.click(within(dialog).getByRole('button', { name: zhTW.record.confirm }));

    await vi.waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(update).toHaveBeenCalledWith(
      'a1',
      expect.objectContaining({ title: '晨跑二', distanceM: 4803 }),
    );
    expect(getToast()).toBe(zhTW.toast.saved);
  });

  it('AC-EDIT-02 GPS 紀錄的時間與距離唯讀', () => {
    renderForm(record({ source: 'gpx' }));

    expect(screen.getByText(zhTW.record.fromTrack)).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: new RegExp('距離') })).not.toBeInTheDocument();
    expect(save()).toBeEnabled();
  });

  it('AC-EDIT-03 手動紀錄未滿 10 分鐘不能儲存', () => {
    renderForm(record({ endedAt: START + 300_000 }));

    expect(screen.getByText(zhTW.record.tooShort)).toBeInTheDocument();
    expect(save()).toBeDisabled();
  });
});
