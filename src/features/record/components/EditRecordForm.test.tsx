import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { activityApi, type ActivityDetail } from '@/features/history';
import { ApiError } from '@/lib/apiError';
import { getToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { EditRecordForm } from './EditRecordForm';

const START = Date.parse('2026-12-01T00:00:00Z');

function record(overrides: Partial<ActivityDetail> = {}): ActivityDetail {
  return {
    id: 'a1',
    version: 1,
    edits: [],
    type: 'run',
    title: '晨跑',
    startedAt: START,
    endedAt: START + 1_800_000,
    localDate: '2026-12-10',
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
      1,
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

async function confirmSave() {
  await userEvent.click(save());
  await userEvent.click(screen.getByRole('button', { name: zhTW.record.confirm }));
}

describe('紀錄編修（#36）', () => {
  it('AC-EDIT-02 GPS 紀錄的爬升唯讀並說明由軌跡計算', () => {
    renderForm(record({ source: 'gpx', ascentM: 35.4 }));
    expect(screen.queryByRole('textbox', { name: fields.ascent })).not.toBeInTheDocument();
    expect(screen.getByText(zhTW.record.fromTrack)).toBeInTheDocument();
  });

  it('手動紀錄可改爬升', async () => {
    const update = vi.spyOn(activityApi, 'updateActivity').mockResolvedValue();
    renderForm();
    await userEvent.type(screen.getByLabelText(fields.ascent), '20');
    await confirmSave();
    expect(update).toHaveBeenCalledWith('a1', expect.objectContaining({ ascentM: 20 }), 1);
  });

  it('AC-EDIT-11 改類型不改標題', async () => {
    renderForm(record({ title: '白天的健走', type: 'walk' }));
    await userEvent.click(screen.getByRole('radio', { name: zhTW.activityType.run }));
    expect(title()).toHaveValue('白天的健走');
  });

  it('AC-EDIT-12 標題清空時提示且不能儲存', async () => {
    renderForm(record({ title: '晨間慢跑', startedAt: Date.parse('2026-12-01T18:00:00+08:00') }));
    await userEvent.clear(title());
    expect(title()).toHaveAttribute('placeholder', '黃昏的跑步');
    expect(screen.getByText(zhTW.record.titleRequired)).toBeInTheDocument();
    expect(save()).toBeDisabled();
  });

  it('AC-EDIT-10 確認後才刪除標籤，並從輸入框移除', async () => {
    vi.spyOn(activityApi, 'getTags').mockResolvedValue([{ id: 't1', name: '晨跑' }]);
    const remove = vi.spyOn(activityApi, 'deleteTag').mockResolvedValue();
    renderForm();

    await userEvent.click(
      await screen.findByRole('button', { name: zhTW.record.deleteTag('晨跑') }),
    );
    expect(remove).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(zhTW.record.deleteTagDescription);
    await userEvent.click(
      within(dialog).getByRole('button', { name: zhTW.record.deleteTagConfirm }),
    );

    await vi.waitFor(() => expect(screen.getByLabelText(fields.tags)).toHaveValue('河濱'));
    expect(remove).toHaveBeenCalledWith('t1');
  });

  it('AC-EDIT-08 版本衝突時提示重新載入，載入後帶入最新內容', async () => {
    vi.spyOn(activityApi, 'updateActivity').mockRejectedValue(new ApiError(409, 'conflict'));
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(
      record({ title: '別處改的', version: 2 }),
    );
    renderForm();
    await confirmSave();

    expect(await screen.findByText(zhTW.record.conflict)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: zhTW.record.reload }));
    await vi.waitFor(() => expect(title()).toHaveValue('別處改的'));
  });
});
