import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { activityApi, type ActivityDetail } from '@/features/history';
import { ApiError } from '@/lib/apiError';
import { isLeaveBlocked } from '@/lib/leaveGuard';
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

function renderForm(activity = record(), onSaved = vi.fn(), inDialog = false) {
  const form = <EditRecordForm activity={activity} onSaved={onSaved} />;
  render(
    <QueryClientProvider client={new QueryClient()}>
      {/* 電腦版的編輯面板本身就是 dialog，標籤欄在它裡面 */}
      {inDialog ? <dialog open>{form}</dialog> : form}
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
    const chips = within(screen.getByRole('list', { name: zhTW.record.myTags }));
    expect(chips.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      '#晨跑',
      '#河濱',
    ]);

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

  it('AC-EDIT-10 在標籤列表按 X 確認後才刪除標籤，並從已選標籤移除', async () => {
    vi.spyOn(activityApi, 'getTags').mockResolvedValue([{ id: 't1', name: '晨跑' }]);
    const remove = vi.spyOn(activityApi, 'deleteTag').mockResolvedValue();
    renderForm();

    await userEvent.click(screen.getByLabelText(fields.tags));
    await userEvent.click(
      await screen.findByRole('button', { name: zhTW.record.deleteTag('晨跑') }),
    );
    expect(remove).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(zhTW.record.deleteTagDescription.replace('\n', ' '));
    await userEvent.click(
      within(dialog).getByRole('button', { name: zhTW.record.deleteTagConfirm }),
    );

    await vi.waitFor(() =>
      expect(screen.queryByRole('button', { name: zhTW.record.removeTag('晨跑') })).toBeNull(),
    );
    expect(screen.getByRole('button', { name: zhTW.record.removeTag('河濱') })).toBeInTheDocument();
    expect(remove).toHaveBeenCalledWith('t1');
  });

  it('已選標籤的 X 確認後只從這筆紀錄移除，不刪除標籤', async () => {
    vi.spyOn(activityApi, 'getTags').mockResolvedValue([{ id: 't1', name: '晨跑' }]);
    const remove = vi.spyOn(activityApi, 'deleteTag').mockResolvedValue();
    const update = vi.spyOn(activityApi, 'updateActivity').mockResolvedValue();
    renderForm();

    await userEvent.click(screen.getByRole('button', { name: zhTW.record.removeTag('晨跑') }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(zhTW.record.removeTagTitle('晨跑'));
    await userEvent.click(
      within(dialog).getByRole('button', { name: zhTW.record.removeTagConfirm }),
    );
    await confirmSave();

    await vi.waitFor(() =>
      expect(update).toHaveBeenCalledWith('a1', expect.objectContaining({ tagNames: ['河濱'] }), 1),
    );
    expect(remove).not.toHaveBeenCalled();
  });

  it('取消移除時標籤留在這筆紀錄', async () => {
    renderForm();

    await userEvent.click(screen.getByRole('button', { name: zhTW.record.removeTag('晨跑') }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: zhTW.record.cancel }),
    );

    expect(screen.getByRole('button', { name: zhTW.record.removeTag('晨跑') })).toBeInTheDocument();
  });

  it('電腦版點標籤欄在下方展開標籤列表，點標籤加到這筆紀錄', async () => {
    vi.spyOn(activityApi, 'getTags').mockResolvedValue([
      { id: 't1', name: '晨跑' },
      { id: 't3', name: '通勤' },
    ]);
    renderForm();

    await userEvent.click(screen.getByLabelText(fields.tags));
    await userEvent.click(await screen.findByRole('button', { name: '#通勤' }));

    expect(screen.getByRole('button', { name: zhTW.record.removeTag('通勤') })).toBeInTheDocument();
  });

  it('輸入還不存在的標籤時下拉列表出現「+」，按下建立並加到這筆紀錄', async () => {
    vi.spyOn(activityApi, 'getTags').mockResolvedValue([{ id: 't1', name: '晨跑' }]);
    const create = vi.spyOn(activityApi, 'createTag').mockResolvedValue({ id: 't9', name: '夜跑' });
    renderForm();

    await userEvent.type(screen.getByLabelText(fields.tags), '#夜跑');
    await userEvent.click(
      await screen.findByRole('button', { name: zhTW.record.createTag('夜跑') }),
    );

    expect(create).toHaveBeenCalledWith('夜跑');
    expect(
      await screen.findByRole('button', { name: zhTW.record.removeTag('夜跑') }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(fields.tags)).toHaveValue('');
  });

  it('分區標題：沒輸入是「最近標籤」，有符合的才出現「相關標籤」，查不到的放「未查詢到此標籤」', async () => {
    vi.spyOn(activityApi, 'getTags').mockResolvedValue([
      { id: 't1', name: '晨跑' },
      { id: 't2', name: '晨泳' },
    ]);
    renderForm();
    const input = screen.getByLabelText(fields.tags);

    await userEvent.click(input);
    expect(await screen.findByText(zhTW.record.tagPickerAll)).toBeInTheDocument();
    expect(screen.queryByText(zhTW.record.tagRelated)).not.toBeInTheDocument();

    // 打到一半：還不是既有標籤（可新增），同時有符合的既有標籤
    await userEvent.type(input, '晨');
    expect(screen.getByText(zhTW.record.tagRelated)).toBeInTheDocument();
    expect(screen.getByText(zhTW.record.tagNotFound)).toBeInTheDocument();

    // 打完整的既有標籤名稱：只剩「相關標籤」
    await userEvent.type(input, '泳');
    expect(screen.getByText(zhTW.record.tagRelated)).toBeInTheDocument();
    expect(screen.queryByText(zhTW.record.tagNotFound)).not.toBeInTheDocument();

    await userEvent.clear(input);
    await userEvent.type(input, '夜跑');
    expect(screen.getByText(zhTW.record.tagNotFound)).toBeInTheDocument();
    expect(screen.queryByText(zhTW.record.tagRelated)).not.toBeInTheDocument();
  });

  it('輸入框沒有焦點時，標籤列表要收起來', async () => {
    vi.spyOn(activityApi, 'getTags').mockResolvedValue([{ id: 't1', name: '晨跑' }]);
    renderForm();
    const input = screen.getByLabelText(fields.tags);

    await userEvent.click(input);
    expect(await screen.findByText(zhTW.record.tagPickerAll)).toBeInTheDocument();

    // 焦點移到別的欄位
    await userEvent.click(screen.getByLabelText(fields.title));
    expect(screen.queryByText(zhTW.record.tagPickerAll)).not.toBeInTheDocument();

    // 再點回輸入框會重新打開；已經在輸入框時再點一次也要能打開
    await userEvent.click(input);
    expect(await screen.findByText(zhTW.record.tagPickerAll)).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByText(zhTW.record.tagPickerAll)).not.toBeInTheDocument();
    await userEvent.click(input);
    expect(await screen.findByText(zhTW.record.tagPickerAll)).toBeInTheDocument();
  });

  it('編輯時沒改動不攔；改了內容離開前先詢問，改回原樣就不再問', async () => {
    renderForm();
    expect(isLeaveBlocked()).toBe(false);

    await userEvent.type(title(), '嗎');
    expect(isLeaveBlocked()).toBe(true);
    expect(await screen.findByRole('dialog', { name: zhTW.record.leaveTitle })).toBeInTheDocument();
    expect(screen.getByText(zhTW.record.leaveText)).toBeInTheDocument();
  });

  it('改了內容後在提示窗選「離開」才放棄修改；選「繼續編輯」留在表單', async () => {
    const onSaved = renderForm();
    await userEvent.type(title(), '嗎');

    act(() => void isLeaveBlocked());
    const dialog = await screen.findByRole('dialog', { name: zhTW.record.leaveTitle });
    await userEvent.click(within(dialog).getByRole('button', { name: zhTW.record.leaveStay }));
    expect(onSaved).not.toHaveBeenCalled();
    expect((title() as HTMLInputElement).value).toContain('嗎');

    act(() => void isLeaveBlocked());
    await userEvent.click(
      within(await screen.findByRole('dialog', { name: zhTW.record.leaveTitle })).getByRole(
        'button',
        { name: zhTW.record.leaveConfirm },
      ),
    );
    expect(onSaved).toHaveBeenCalled();
  });

  it('按「復原」把改動還原後，離開不再詢問', async () => {
    renderForm();
    await userEvent.type(title(), '嗎');
    await userEvent.click(screen.getByRole('button', { name: zhTW.record.restore }));
    expect(isLeaveBlocked()).toBe(false);
  });

  it('已選標籤時，點標籤旁的空白也要收起列表，不會又把焦點轉回輸入框', async () => {
    vi.spyOn(activityApi, 'getTags').mockResolvedValue([
      { id: 't1', name: '晨跑' },
      { id: 't2', name: '通勤' },
    ]);
    renderForm();
    const input = screen.getByLabelText(fields.tags);

    await userEvent.click(input);
    await userEvent.click(await screen.findByRole('button', { name: '#晨跑' }));
    await userEvent.click(input);
    expect(await screen.findByText(zhTW.record.tagPickerAll)).toBeInTheDocument();

    // 點已選的「#晨跑」標籤本體（不是 X）：算點空白，列表收起、輸入框失去焦點
    await userEvent.click(
      within(screen.getByRole('list', { name: zhTW.record.myTags })).getByText('#晨跑'),
    );
    expect(screen.queryByText(zhTW.record.tagPickerAll)).not.toBeInTheDocument();
    expect(input).not.toHaveFocus();
  });

  it('表單放在 dialog 面板裡時，點其他欄位也要收起標籤列表', async () => {
    vi.spyOn(activityApi, 'getTags').mockResolvedValue([{ id: 't1', name: '晨跑' }]);
    renderForm(record(), vi.fn(), true);
    const input = screen.getByLabelText(fields.tags);

    await userEvent.click(input);
    expect(await screen.findByText(zhTW.record.tagPickerAll)).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText(fields.title));
    expect(screen.queryByText(zhTW.record.tagPickerAll)).not.toBeInTheDocument();

    // 點面板裡的空白處（不是欄位）同樣收起
    await userEvent.click(input);
    expect(await screen.findByText(zhTW.record.tagPickerAll)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('dialog', { hidden: true }));
    expect(screen.queryByText(zhTW.record.tagPickerAll)).not.toBeInTheDocument();
  });

  describe('手機寬度', () => {
    beforeEach(() => {
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query.includes('max-width'),
        addEventListener: () => {},
        removeEventListener: () => {},
      }));
    });
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('點標籤欄開全螢幕挑選畫面，選了標籤回到表單並加入', async () => {
      vi.spyOn(activityApi, 'getTags').mockResolvedValue([{ id: 't3', name: '通勤' }]);
      renderForm();

      await userEvent.click(screen.getByLabelText(fields.tags));
      const sheet = await screen.findByRole('dialog', { name: zhTW.record.tagPickerTitle });
      await userEvent.click(await within(sheet).findByRole('button', { name: '#通勤' }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: zhTW.record.removeTag('通勤') }),
      ).toBeInTheDocument();
    });

    it('在挑選畫面輸入新名稱可新增標籤', async () => {
      renderForm();

      await userEvent.click(screen.getByLabelText(fields.tags));
      const sheet = await screen.findByRole('dialog', { name: zhTW.record.tagPickerTitle });
      await userEvent.type(within(sheet).getByLabelText(fields.tags), '夜跑{Enter}');

      expect(
        screen.getByRole('button', { name: zhTW.record.removeTag('夜跑') }),
      ).toBeInTheDocument();
    });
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

describe('備註字數上限（#215，暫定 500 字）', () => {
  it('limits the note input to 500 characters', () => {
    renderForm();
    expect(screen.getByLabelText(fields.note)).toHaveAttribute('maxlength', '500');
  });
});
