import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { activityApi } from '@/features/history';
import { userApi, type Profile } from '@/features/user/api';
import { ApiError } from '@/lib/apiError';
import { setMoreOptionsAutoOpen } from '@/lib/recordPrefs';
import { getToast, getToastTone } from '@/lib/toastStore';
import { isLeaveBlocked } from '@/lib/leaveGuard';
import { zhTW } from '@/locales/zh-TW';

import * as recordingDraft from '../recordingDraft';
import { CreateRecordPage } from './CreateRecordPage';

function ListMarker() {
  const { search } = useLocation();
  return <p>{`列表頁${search}`}</p>;
}

function renderPage(
  entries: (string | { pathname: string; state: unknown })[] = ['/record/new'],
  index?: number,
) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={entries} initialIndex={index}>
        <Routes>
          <Route path="/record/new" element={<CreateRecordPage />} />
          <Route path="/history" element={<ListMarker />} />
          <Route path="/workout/select" element={<p>選擇頁</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const { fields } = zhTW.record;
const NO_COINS = { items: [], isTooOld: false };

beforeEach(() => {
  // 台灣時間 2026-12-10 07:46
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-09T23:46:00Z'));
  // 預設會自動展開更多選項；其他測試從收合開始
  setMoreOptionsAutoOpen(false);
});

afterEach(() => {
  vi.useRealTimers();
  // 還原對 activityApi 的假實作，免得影響後面要讀回紀錄的測試
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('建立紀錄頁', () => {
  it('標題為「建立紀錄」，欄位依設計稿排列', () => {
    renderPage();

    expect(screen.getByRole('heading', { name: zhTW.record.createTitle })).toBeInTheDocument();
    for (const label of [fields.title, fields.type, fields.start, fields.end, fields.distance]) {
      expect(screen.getByText(label, { exact: false })).toBeInTheDocument();
    }
  });

  it('開始與結束時間之間有淺藍色、透明度 80% 的箭頭', () => {
    renderPage();
    const start = screen.getByRole('button', { name: new RegExp(`^${fields.start}：`) });
    const arrow =
      start.closest('[data-field]')?.parentElement?.nextElementSibling?.firstElementChild;

    expect(arrow?.tagName.toLowerCase()).toBe('svg');
    expect(arrow).toHaveClass('text-sky', 'opacity-80');
  });

  it('標題可以輸入', async () => {
    renderPage();
    const input = screen.getByLabelText(new RegExp(fields.title));

    await userEvent.type(input, '晨跑・河濱公園');
    expect(input).toHaveValue('晨跑・河濱公園');
  });

  it('運動類型三選一（跑步、自行車、健走），預設健走', async () => {
    renderPage();
    const group = screen.getByRole('group', { name: fields.type });
    const radios = within(group).getAllByRole('radio');

    expect(radios.map((radio) => (radio as HTMLInputElement).value)).toEqual([
      'run',
      'ride',
      'walk',
    ]);
    expect(within(group).getByLabelText(zhTW.activityType.walk)).toBeChecked();

    await userEvent.click(within(group).getByLabelText(zhTW.activityType.ride));
    expect(within(group).getByLabelText(zhTW.activityType.ride)).toBeChecked();
    expect(within(group).getByLabelText(zhTW.activityType.walk)).not.toBeChecked();
  });

  it('時間預設：結束是現在，開始是昨天同一時間', () => {
    renderPage();

    expect(
      screen.getByRole('button', { name: `${fields.end}：2026.12.10｜07:46` }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: `${fields.start}：2026.12.09｜07:46` }),
    ).toBeInTheDocument();
  });

  it('個人偏好開啟（預設）時，進入頁面就展開更多選項', () => {
    setMoreOptionsAutoOpen(true);
    renderPage();

    expect(screen.getByRole('button', { name: zhTW.record.lessOptions })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByRole('button', { name: zhTW.history.mood.happy })).toBeInTheDocument();
    expect(screen.getByLabelText(new RegExp(fields.note))).toBeInTheDocument();
  });

  it('個人偏好關閉時，更多選項維持收合', () => {
    setMoreOptionsAutoOpen(false);
    renderPage();

    expect(screen.getByRole('button', { name: zhTW.record.moreOptions })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.queryByRole('button', { name: zhTW.history.mood.happy })).not.toBeInTheDocument();
  });

  it('心情在「更多選項」裡，三個圖示切換，再按一次取消', async () => {
    renderPage();
    expect(screen.queryByRole('button', { name: zhTW.history.mood.happy })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: zhTW.record.moreOptions }));
    const happy = screen.getByRole('button', { name: zhTW.history.mood.happy });
    const sad = screen.getByRole('button', { name: zhTW.history.mood.sad });
    expect(screen.getByLabelText(new RegExp(fields.note))).toBeInTheDocument();

    await userEvent.click(happy);
    expect(happy).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(sad);
    expect(happy).toHaveAttribute('aria-pressed', 'false');
    expect(sad).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(sad);
    expect(sad).toHaveAttribute('aria-pressed', 'false');
  });

  it('更多選項裡有「標籤」欄位，收起時有輸入就保留', async () => {
    renderPage();
    expect(screen.queryByLabelText(fields.tags)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: zhTW.record.moreOptions }));
    await userEvent.type(screen.getByLabelText(fields.tags), '河濱');
    await userEvent.click(screen.getByRole('button', { name: zhTW.record.lessOptions }));

    expect(screen.getByLabelText(fields.tags)).toHaveValue('河濱');
    expect(screen.queryByLabelText(fields.note)).not.toBeInTheDocument();
  });

  it('收起更多選項時，有輸入內容的選項仍然顯示，只收起沒輸入的', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: zhTW.record.moreOptions }));
    await userEvent.type(screen.getByLabelText(new RegExp(fields.note)), '天氣很好');

    await userEvent.click(screen.getByRole('button', { name: zhTW.record.lessOptions }));
    expect(screen.getByLabelText(new RegExp(fields.note))).toHaveValue('天氣很好');
    expect(screen.queryByRole('button', { name: zhTW.history.mood.happy })).not.toBeInTheDocument();

    // 選了心情、清空備註後，換成只顯示心情
    await userEvent.click(screen.getByRole('button', { name: zhTW.record.moreOptions }));
    await userEvent.click(screen.getByRole('button', { name: zhTW.history.mood.sad }));
    await userEvent.clear(screen.getByLabelText(new RegExp(fields.note)));
    await userEvent.click(screen.getByRole('button', { name: zhTW.record.lessOptions }));
    expect(screen.queryByLabelText(new RegExp(fields.note))).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: zhTW.history.mood.sad })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('輸入距離後依時間算出配速；自行車改顯示時速', async () => {
    renderPage();
    // 24 小時 / 144 km = 6 km/h = 10'00"
    await userEvent.type(screen.getByLabelText(fields.distance, { exact: false }), '144');
    expect(screen.getByTestId('pace')).toHaveTextContent(`10'00" ${zhTW.unit.pace}`);

    await userEvent.click(screen.getByLabelText(zhTW.activityType.ride));
    expect(screen.getByTestId('pace')).toHaveTextContent(`6.0 ${zhTW.unit.speed}`);
  });

  it('距離標題後面有「最多輸入小數點後二位數」的提示', () => {
    renderPage();

    expect(screen.getByText(zhTW.record.distanceHint)).toBeInTheDocument();
    expect(screen.getByLabelText(fields.distance, { exact: false })).toHaveAccessibleDescription(
      zhTW.record.distanceHint,
    );
  });

  it('距離只能輸入數字，離開欄位時自動四捨五入到小數點後二位', async () => {
    renderPage();
    const input = screen.getByLabelText(fields.distance, { exact: false });

    await userEvent.type(input, 'a5.1286');
    expect(input).toHaveValue('5.1286');
    await userEvent.tab();
    expect(input).toHaveValue('5.13');

    await userEvent.clear(input);
    await userEvent.type(input, '1.005');
    await userEvent.tab();
    expect(input).toHaveValue('1.01');

    await userEvent.clear(input);
    await userEvent.type(input, '7');
    await userEvent.tab();
    expect(input).toHaveValue('7.00');
  });

  it('運動類型切換時，選中那格的底色換成該運動的代表色並水平滑動', async () => {
    renderPage();
    const group = screen.getByRole('group', { name: fields.type });
    const thumb = group.querySelector('span[aria-hidden="true"]') as HTMLElement;

    expect(thumb).toHaveClass('bg-activity-walk');
    expect(thumb.style.transform).toBe('translateX(200%)');
    expect(thumb).toHaveClass('transition-[transform,background-color]');

    await userEvent.click(within(group).getByLabelText(zhTW.activityType.run));
    expect(thumb).toHaveClass('bg-activity-run');
    expect(thumb.style.transform).toBe('translateX(0%)');
    await userEvent.click(within(group).getByLabelText(zhTW.activityType.ride));
    expect(thumb).toHaveClass('bg-activity-ride');
    expect(thumb.style.transform).toBe('translateX(100%)');
  });

  it('每個運動類型前面有該運動的圖示', () => {
    renderPage();
    const group = screen.getByRole('group', { name: fields.type });

    for (const label of Array.from(group.querySelectorAll('label'))) {
      expect(label.querySelector('svg')).toBeInTheDocument();
    }
  });

  it('必填資料（時間區間、距離）還沒填齊時「建立」停用，填齊後可以按；標題不是必填', async () => {
    renderPage();
    const create = screen.getByRole('button', { name: zhTW.record.create });
    expect(create).toBeDisabled();

    await userEvent.type(screen.getByLabelText(fields.distance, { exact: false }), '3.5');
    expect(create).toBeEnabled();

    await userEvent.clear(screen.getByLabelText(fields.distance, { exact: false }));
    expect(create).toBeDisabled();
  });

  it('標題沒填時，預設為「開始日期-運動類型」並隨類型與開始時間變化', async () => {
    renderPage();
    const input = screen.getByLabelText(new RegExp(fields.title));

    expect(input).toHaveAttribute('placeholder', '2026.12.09-健走');
    await userEvent.click(screen.getByLabelText(zhTW.activityType.run));
    expect(input).toHaveAttribute('placeholder', '2026.12.09-跑步');
  });

  it('沒填標題按「建立」，提示窗特別註記尚未填寫標題並寫出預設名稱', async () => {
    renderPage();
    await userEvent.type(screen.getByLabelText(fields.distance, { exact: false }), '3.5');

    await userEvent.click(screen.getByRole('button', { name: zhTW.record.create }));
    const dialog = screen.getByRole('dialog', { name: zhTW.record.confirmUntitledTitle });
    expect(dialog).toHaveTextContent(zhTW.record.confirmUntitledDescription('2026.12.09-健走'));
  });

  it('在提示窗按「建立」後存下紀錄、顯示「建立成功」並回到列表', async () => {
    const create = vi.spyOn(activityApi, 'createActivity');
    renderPage();
    await userEvent.type(screen.getByLabelText(fields.distance, { exact: false }), '5');
    await userEvent.click(screen.getByRole('button', { name: zhTW.record.create }));
    const dialog = screen.getByRole('dialog');

    await userEvent.click(within(dialog).getByRole('button', { name: zhTW.record.create }));

    expect(await screen.findByText('列表頁')).toBeInTheDocument();
    expect(getToast()).toBe(zhTW.toast.created);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ title: '2026.12.09-健走', distanceM: 5000, source: 'manual' }),
    );
  });

  it('從列表新增：獲得的荷包蛋接在建立成功的提示後面（FR-COIN-07）', async () => {
    vi.spyOn(activityApi, 'createActivity').mockResolvedValue({
      activityId: 'new',
      kcal: 294,
      brokenRecords: [],
      badges: [],
      coins: { items: [{ type: 'activity', amount: 10 }], isTooOld: false },
    });
    renderPage();
    await userEvent.type(screen.getByLabelText(fields.distance, { exact: false }), '5');
    await userEvent.click(screen.getByRole('button', { name: zhTW.record.create }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: zhTW.record.create }),
    );

    expect(await screen.findByText('列表頁')).toBeInTheDocument();
    expect(getToast()).toBe(`${zhTW.toast.created}，${zhTW.workout.coins.earned(10)}`);
  });

  it('AC-COIN-25 從列表新增超過 7 天的紀錄：提示不會獲得荷包蛋', async () => {
    vi.spyOn(activityApi, 'createActivity').mockResolvedValue({
      activityId: 'new',
      kcal: 294,
      brokenRecords: [],
      badges: [],
      coins: { items: [], isTooOld: true },
    });
    renderPage();
    await userEvent.type(screen.getByLabelText(fields.distance, { exact: false }), '5');
    await userEvent.click(screen.getByRole('button', { name: zhTW.record.create }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: zhTW.record.create }),
    );

    expect(await screen.findByText('列表頁')).toBeInTheDocument();
    expect(getToast()).toBe(`${zhTW.toast.created}，${zhTW.workout.coins.tooOld}`);
  });

  it('標籤可用逗號、頓號、空格或 # 分隔，重複的只算一個', async () => {
    const create = vi.spyOn(activityApi, 'createActivity').mockResolvedValue({
      activityId: 'new',
      kcal: 294,
      brokenRecords: [],
      badges: [],
      coins: NO_COINS,
    });
    renderPage();
    await userEvent.type(screen.getByLabelText(fields.distance, { exact: false }), '5');
    await userEvent.click(screen.getByRole('button', { name: zhTW.record.moreOptions }));
    await userEvent.type(screen.getByLabelText(fields.tags), '#sunset、晨跑,通勤 晨跑');
    await userEvent.click(screen.getByRole('button', { name: zhTW.record.create }));

    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: zhTW.record.create }),
    );

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ tagNames: ['sunset', '晨跑', '通勤'] }),
    );
  });

  it('標籤輸入按 Enter 加成「#內容」，儲存時送出', async () => {
    const create = vi.spyOn(activityApi, 'createActivity').mockResolvedValue({
      activityId: 'new',
      kcal: 294,
      brokenRecords: [],
      badges: [],
      coins: NO_COINS,
    });
    renderPage();
    await userEvent.type(screen.getByLabelText(fields.distance, { exact: false }), '5');
    await userEvent.click(screen.getByRole('button', { name: zhTW.record.moreOptions }));
    await userEvent.type(screen.getByLabelText(fields.tags), '#河濱{Enter}');

    expect(screen.getByRole('button', { name: zhTW.record.removeTag('河濱') })).toBeInTheDocument();
    expect(screen.getByLabelText(fields.tags)).toHaveValue('');
    await userEvent.click(screen.getByRole('button', { name: zhTW.record.create }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: zhTW.record.create }),
    );

    expect(create).toHaveBeenCalledWith(expect.objectContaining({ tagNames: ['河濱'] }));
  });

  it('按「建立」先跳出確認提示窗，取消後關閉', async () => {
    renderPage();
    await userEvent.type(screen.getByLabelText(new RegExp(fields.title)), '晨跑');
    await userEvent.type(screen.getByLabelText(fields.distance, { exact: false }), '3.5');

    await userEvent.click(screen.getByRole('button', { name: zhTW.record.create }));
    const dialog = screen.getByRole('dialog', { name: zhTW.record.confirmTitle });
    expect(dialog).toHaveTextContent(zhTW.record.confirmDescription);

    await userEvent.click(within(dialog).getByRole('button', { name: zhTW.record.cancel }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('建立失敗時關掉確認提示窗、改用小提示告知，再按「建立」不會還顯示舊的失敗訊息', async () => {
    vi.spyOn(activityApi, 'createActivity').mockRejectedValueOnce(new ApiError(0, 'network'));
    renderPage();
    await userEvent.type(screen.getByLabelText(new RegExp(fields.title)), '晨跑');
    await userEvent.type(screen.getByLabelText(fields.distance, { exact: false }), '3.5');

    await userEvent.click(screen.getByRole('button', { name: zhTW.record.create }));
    let dialog = screen.getByRole('dialog', { name: zhTW.record.confirmTitle });
    await userEvent.click(within(dialog).getByRole('button', { name: zhTW.record.create }));
    await waitFor(() => expect(getToast()).toBe(zhTW.record.createError));
    expect(getToastTone()).toBe('error');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: zhTW.record.create }));
    dialog = screen.getByRole('dialog', { name: zhTW.record.confirmTitle });
    expect(dialog).toHaveTextContent(zhTW.record.confirmDescription);
    expect(dialog).not.toHaveTextContent(zhTW.record.createError);
  });
});

async function openStart() {
  await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${fields.start}：`) }));
  return screen.getByRole('dialog', { name: fields.start });
}

describe('日期時間選擇', () => {
  it('點開始時間欄位會升起選擇畫面，目前的日期與時間是選中的', async () => {
    renderPage();
    const sheet = await openStart();

    expect(within(sheet).getByRole('button', { name: '12月9日 週三' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const hour = within(sheet).getByRole('group', { name: zhTW.record.pickerHour });
    const minute = within(sheet).getByRole('group', { name: zhTW.record.pickerMinute });
    expect(within(hour).getByRole('button', { name: '07' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(minute).getByRole('button', { name: '46' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('選了日期與時間按「確定」才會套用', async () => {
    renderPage();
    const sheet = await openStart();

    await userEvent.click(within(sheet).getByRole('button', { name: '12月8日 週二' }));
    await userEvent.click(
      within(within(sheet).getByRole('group', { name: zhTW.record.pickerHour })).getByRole(
        'button',
        { name: '06' },
      ),
    );
    await userEvent.click(
      within(within(sheet).getByRole('group', { name: zhTW.record.pickerMinute })).getByRole(
        'button',
        { name: '30' },
      ),
    );
    await userEvent.click(within(sheet).getByRole('button', { name: zhTW.record.confirm }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: `${fields.start}：2026.12.08｜06:30` }),
    ).toBeInTheDocument();
  });

  it('按「取消」不改變時間', async () => {
    renderPage();
    const sheet = await openStart();

    await userEvent.click(within(sheet).getByRole('button', { name: '12月8日 週二' }));
    await userEvent.click(within(sheet).getByRole('button', { name: zhTW.record.cancel }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: `${fields.start}：2026.12.09｜07:46` }),
    ).toBeInTheDocument();
  });

  it('點選中的日期開啟月曆，收起月曆後時間選單仍在，日期不變', async () => {
    renderPage();
    const sheet = await openStart();

    await userEvent.click(within(sheet).getByRole('button', { name: '12月9日 週三' }));
    const calendar = screen.getByRole('dialog', { name: zhTW.record.datePickerTitle });
    await userEvent.click(within(calendar).getByRole('button', { name: '2026.12.01' }));
    await userEvent.click(
      within(calendar).getByRole('button', { name: zhTW.record.closeDatePicker }),
    );

    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(within(sheet).getByRole('button', { name: '12月9日 週三' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('月曆按「確定」後，滾輪換到那一天', async () => {
    renderPage();
    const sheet = await openStart();

    await userEvent.click(within(sheet).getByRole('button', { name: '12月9日 週三' }));
    const calendar = screen.getByRole('dialog', { name: zhTW.record.datePickerTitle });
    await userEvent.click(within(calendar).getByRole('button', { name: '2026.12.01' }));
    await userEvent.click(within(calendar).getByRole('button', { name: zhTW.record.confirm }));

    expect(within(sheet).getByRole('button', { name: '12月1日 週二' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('「今天」把日期切到今天', async () => {
    renderPage();
    const sheet = await openStart();

    await userEvent.click(within(sheet).getByRole('button', { name: zhTW.record.today }));
    expect(within(sheet).getByRole('button', { name: '12月10日 週四' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('抓住上方橫條往下拖超過距離就收起，不改變輸入的資料', async () => {
    renderPage();
    const sheet = await openStart();
    await userEvent.click(within(sheet).getByRole('button', { name: '12月8日 週二' }));

    const handle = within(sheet).getByRole('button', { name: zhTW.record.closePicker });
    fireEvent.pointerDown(handle, { clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 140, pointerId: 1 });
    // 拖曳中畫面跟著手往下移
    expect(sheet.style.transform).toBe('translateY(40px)');
    fireEvent.pointerMove(handle, { clientY: 220, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: 220, pointerId: 1 });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: `${fields.start}：2026.12.09｜07:46` }),
    ).toBeInTheDocument();
  });

  it('往下拖的距離不夠就彈回原位，不收起', async () => {
    renderPage();
    const sheet = await openStart();

    const handle = within(sheet).getByRole('button', { name: zhTW.record.closePicker });
    fireEvent.pointerDown(handle, { clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 130, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: 130, pointerId: 1 });

    expect(screen.getByRole('dialog', { name: fields.start })).toBeInTheDocument();
    expect(sheet.style.transform).toBe('translateY(0px)');
  });

  it('點一下上方橫條也能收起，按 Esc 同樣不改變資料', async () => {
    renderPage();
    let sheet = await openStart();
    await userEvent.click(within(sheet).getByRole('button', { name: zhTW.record.closePicker }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    sheet = await openStart();
    await userEvent.click(within(sheet).getByRole('button', { name: '12月8日 週二' }));
    // 瀏覽器按 Esc 時會對 dialog 觸發 cancel 事件（jsdom 不會自己觸發）
    fireEvent(sheet, new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: `${fields.start}：2026.12.09｜07:46` }),
    ).toBeInTheDocument();
  });

  it('結束時間不晚於開始時間時顯示提示', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${fields.end}：`) }));
    const sheet = screen.getByRole('dialog', { name: fields.end });

    await userEvent.click(within(sheet).getByRole('button', { name: '12月8日 週二' }));
    await userEvent.click(within(sheet).getByRole('button', { name: zhTW.record.confirm }));

    expect(screen.getByRole('alert')).toHaveTextContent(zhTW.record.endBeforeStart);
  });

  it('日期滾輪可以用上下鍵切換', async () => {
    renderPage();
    const sheet = await openStart();
    const selected = within(sheet).getByRole('button', { name: '12月9日 週三' });

    selected.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(within(sheet).getByRole('button', { name: '12月10日 週四' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});

describe('時間最晚只能選到現在', () => {
  it('最新那天的小時只列到現在的小時，分鐘只列到現在的分鐘', async () => {
    renderPage();
    const sheet = await openStart();
    await userEvent.click(within(sheet).getByRole('button', { name: zhTW.record.today }));

    const hour = within(sheet).getByRole('group', { name: zhTW.record.pickerHour });
    const minute = within(sheet).getByRole('group', { name: zhTW.record.pickerMinute });
    expect(within(hour).getByRole('button', { name: '07' })).toBeInTheDocument();
    expect(within(hour).queryByRole('button', { name: '08' })).not.toBeInTheDocument();
    expect(within(minute).getByRole('button', { name: '46' })).toBeInTheDocument();
    expect(within(minute).queryByRole('button', { name: '47' })).not.toBeInTheDocument();
  });

  it('日期沒有今天之後的選項；同一小時以前的小時可選滿 59 分', async () => {
    renderPage();
    const sheet = await openStart();
    expect(within(sheet).queryByRole('button', { name: '12月11日 週五' })).not.toBeInTheDocument();

    await userEvent.click(within(sheet).getByRole('button', { name: zhTW.record.today }));
    await userEvent.click(
      within(within(sheet).getByRole('group', { name: zhTW.record.pickerHour })).getByRole(
        'button',
        { name: '05' },
      ),
    );
    const minute = within(sheet).getByRole('group', { name: zhTW.record.pickerMinute });
    expect(within(minute).getByRole('button', { name: '59' })).toBeInTheDocument();
  });

  it('選到今天 07 點後再選 46 分以後的值，換成今天會縮回現在的分鐘', async () => {
    renderPage();
    const sheet = await openStart();
    // 昨天 07:46 → 改成昨天 23:59，再切到今天：時分縮回 07:46
    await userEvent.click(
      within(within(sheet).getByRole('group', { name: zhTW.record.pickerHour })).getByRole(
        'button',
        { name: '23' },
      ),
    );
    await userEvent.click(
      within(within(sheet).getByRole('group', { name: zhTW.record.pickerMinute })).getByRole(
        'button',
        { name: '59' },
      ),
    );
    await userEvent.click(within(sheet).getByRole('button', { name: zhTW.record.today }));
    await userEvent.click(within(sheet).getByRole('button', { name: zhTW.record.confirm }));

    expect(
      screen.getByRole('button', { name: `${fields.start}：2026.12.10｜07:46` }),
    ).toBeInTheDocument();
  });
});

describe('返回與取消', () => {
  it('從列表按「建立」進入時，返回回到列表並保留列表的網址參數', async () => {
    renderPage(['/history?sort=kcalDesc', '/record/new'], 1);

    await userEvent.click(screen.getByRole('button', { name: zhTW.nav.back }));
    expect(await screen.findByText('列表頁?sort=kcalDesc')).toBeInTheDocument();
  });

  it('直接開啟網址時返回回到列表', async () => {
    renderPage();

    await userEvent.click(screen.getByRole('button', { name: zhTW.nav.back }));
    expect(await screen.findByText('列表頁')).toBeInTheDocument();
  });

  it('「取消」與返回一樣回到列表', async () => {
    renderPage();

    await userEvent.click(screen.getByRole('button', { name: zhTW.record.cancel }));
    expect(await screen.findByText('列表頁')).toBeInTheDocument();
  });

  it('已輸入內容時，返回先跳確認；繼續編輯留在表單、輸入還在', async () => {
    renderPage();
    await userEvent.type(screen.getByLabelText(zhTW.record.fields.title), '晨間散步');

    await userEvent.click(screen.getByRole('button', { name: zhTW.nav.back }));
    const dialog = await screen.findByRole('dialog', { name: zhTW.record.leaveTitle });
    await userEvent.click(within(dialog).getByRole('button', { name: zhTW.record.leaveStay }));

    expect(screen.queryByText('列表頁')).not.toBeInTheDocument();
    expect(screen.getByLabelText(zhTW.record.fields.title)).toHaveValue('晨間散步');
  });

  it('已輸入內容時，確認離開才回到列表；按「取消」鈕也一樣先詢問', async () => {
    renderPage();
    await userEvent.type(screen.getByLabelText(zhTW.record.fields.distance, { exact: false }), '3');

    await userEvent.click(screen.getByRole('button', { name: zhTW.record.cancel }));
    const dialog = await screen.findByRole('dialog', { name: zhTW.record.leaveTitle });
    expect(screen.queryByText('列表頁')).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: zhTW.record.leaveConfirm }));
    expect(await screen.findByText('列表頁')).toBeInTheDocument();
  });

  it('外層面板要關閉（點背景、按 Esc）時，有輸入內容也先詢問', async () => {
    renderPage();
    expect(isLeaveBlocked()).toBe(false);

    await userEvent.type(screen.getByLabelText(zhTW.record.fields.title), '晨');
    let blocked = false;
    act(() => {
      blocked = isLeaveBlocked();
    });
    expect(blocked).toBe(true);
    expect(await screen.findByRole('dialog', { name: zhTW.record.leaveTitle })).toBeInTheDocument();
  });

  it('輸入後又清空，返回不再詢問', async () => {
    renderPage();
    const input = screen.getByLabelText(zhTW.record.fields.title);
    await userEvent.type(input, '晨');
    await userEvent.clear(input);

    await userEvent.click(screen.getByRole('button', { name: zhTW.nav.back }));
    expect(await screen.findByText('列表頁')).toBeInTheDocument();
  });
});

// 計時頁帶過來的預填值（#78）。台灣時間 07:00:20 開始、計了 25 分 40 秒
const timed = {
  pathname: '/record/new',
  state: {
    activityType: 'run',
    startedAt: Date.parse('2026-12-09T23:00:20Z'),
    durationSec: 1540,
  },
};
const fieldButton = (label: string) =>
  screen.getByRole('button', { name: new RegExp(`^${label}：`) });
const typeDistance = () => userEvent.type(screen.getByLabelText(new RegExp('距離')), '3');
const createButton = () => screen.getByRole('button', { name: zhTW.record.create });

const chooseFile = () => screen.queryByRole('button', { name: zhTW.record.chooseFile });
const pickSource = async (from: string, to: string) => {
  await userEvent.click(screen.getByRole('button', { name: `${fields.source} ${from}` }));
  await userEvent.click(screen.getByRole('button', { name: to }));
};

describe('建立紀錄頁：最短時長與計時帶入', () => {
  it('計時帶來的紀錄建立後接完成冒險頁，內容照建立的紀錄', async () => {
    renderPage([timed]);

    await typeDistance();
    await userEvent.click(createButton());
    // 送出前還有一次確認
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: zhTW.record.create }),
    );

    expect(await screen.findByText(zhTW.workout.resultTitle)).toBeInTheDocument();
    expect(screen.getByText('3.00')).toBeInTheDocument();
    expect(screen.getByText('25:00')).toBeInTheDocument();
  });

  it('規格範例：10 分鐘、2.5 公里，結算頁顯示 2.50 km 與 10:00', async () => {
    renderPage([{ ...timed, state: { ...timed.state, durationSec: 600 } }]);

    await userEvent.type(screen.getByLabelText(new RegExp('距離')), '2.5');
    await userEvent.click(createButton());
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: zhTW.record.create }),
    );

    expect(await screen.findByText(zhTW.workout.resultTitle)).toBeInTheDocument();
    expect(screen.getByText('2.50')).toBeInTheDocument();
    expect(screen.getByText('10:00')).toBeInTheDocument();
  });

  it.each([
    [8, false],
    [10, true],
  ])('AC-REC-02 時長 %i 分鐘', async (minutes, canSave) => {
    renderPage([
      {
        ...timed,
        state: { ...timed.state, durationSec: minutes * 60 },
      },
    ]);
    await typeDistance();

    expect(screen.queryByText(zhTW.record.tooShortCreate) === null).toBe(canSave);
    expect(createButton().hasAttribute('disabled')).toBe(!canSave);
  });

  it('AC-REC-02 計時不到 1 分鐘也顯示未滿 10 分鐘，不是時間順序錯誤', () => {
    renderPage([{ ...timed, state: { ...timed.state, durationSec: 11 } }]);

    expect(screen.getByText(zhTW.record.tooShortCreate)).toBeInTheDocument();
    expect(screen.queryByText(zhTW.record.endBeforeStart)).not.toBeInTheDocument();
  });

  it('帶入類型、開始時間，結束時間是開始加上計時的分鐘數', async () => {
    const create = vi.spyOn(activityApi, 'createActivity');
    renderPage([timed]);

    expect(screen.getByText('2026.12.10 07:00')).toBeInTheDocument();
    expect(screen.getByText('2026.12.10 07:25')).toBeInTheDocument();
    await typeDistance();
    await userEvent.click(createButton());
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: zhTW.record.create }),
    );

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'run',
        startedAt: Date.parse('2026-12-09T23:00:00Z'),
        endedAt: Date.parse('2026-12-09T23:25:00Z'),
      }),
    );
    expect(await screen.findByText(zhTW.workout.resultTitle)).toBeInTheDocument();
  });

  it('計時帶入的開始、結束時間與資料來源不能修改', () => {
    renderPage([timed]);

    for (const label of [fields.start, fields.end, fields.source]) {
      expect(
        screen.queryByRole('button', { name: new RegExp(`^${label}`) }),
      ).not.toBeInTheDocument();
    }
    expect(screen.getByText(zhTW.detail.source.manual)).toBeInTheDocument();
    // 距離仍要自己填
    expect(screen.getByLabelText(new RegExp('距離'))).toBeEnabled();
  });

  it('資料來源選手動輸入以外時出現選擇檔案按鈕，選好後顯示檔名', async () => {
    renderPage();
    expect(chooseFile()).not.toBeInTheDocument();

    await pickSource(zhTW.detail.source.manual, zhTW.detail.source.gpx);
    expect(chooseFile()).toBeInTheDocument();
    const input = screen.getByTestId('source-file');
    expect(input).toHaveAttribute('accept', '.gpx');
    await userEvent.upload(input, new File(['<gpx/>'], 'morning.gpx'));
    expect(screen.getByText('morning.gpx')).toBeInTheDocument();

    // 換來源後清掉原本選的檔案
    await pickSource(zhTW.detail.source.gpx, zhTW.detail.source.fit);
    expect(screen.queryByText('morning.gpx')).not.toBeInTheDocument();

    await pickSource(zhTW.detail.source.fit, zhTW.detail.source.manual);
    expect(chooseFile()).not.toBeInTheDocument();
  });

  // 台灣時間 12/05 07:00–07:25，緯度差 0.009 度約 1.00 公里
  const trackFile = new File(
    [
      '<gpx><trk><trkseg>' +
        '<trkpt lat="25" lon="121.5"><time>2026-12-04T23:00:00Z</time></trkpt>' +
        '<trkpt lat="25.009" lon="121.5"><time>2026-12-04T23:25:00Z</time></trkpt>' +
        '</trkseg></trk></gpx>',
    ],
    'morning.gpx',
  );

  it('匯入檔案後帶入時間與距離並鎖住，建立時送出檔案的數值', async () => {
    const create = vi.spyOn(activityApi, 'createActivity');
    renderPage();
    await pickSource(zhTW.detail.source.manual, zhTW.detail.source.gpx);
    // 還沒選檔不能建立
    expect(createButton()).toBeDisabled();

    await userEvent.upload(screen.getByTestId('source-file'), trackFile);

    expect(await screen.findByText('2026.12.05 07:00')).toBeInTheDocument();
    expect(screen.getByText('2026.12.05 07:25')).toBeInTheDocument();
    expect(screen.getByText('1.00')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /距離/ })).not.toBeInTheDocument();
    await userEvent.click(createButton());
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: zhTW.record.create }),
    );
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'gpx',
        startedAt: Date.parse('2026-12-04T23:00:00Z'),
        endedAt: Date.parse('2026-12-04T23:25:00Z'),
        distanceM: 1000,
      }),
    );
  });

  async function submitGpx() {
    renderPage();
    await pickSource(zhTW.detail.source.manual, zhTW.detail.source.gpx);
    await userEvent.upload(screen.getByTestId('source-file'), trackFile);
    await screen.findByText('2026.12.05 07:00');
    await userEvent.click(createButton());
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: zhTW.record.create }),
    );
  }

  it('AC-REC-06 匯入可能重複時提示，選「仍要匯入」帶 confirmDuplicate 重送', async () => {
    const create = vi
      .spyOn(activityApi, 'createActivity')
      .mockRejectedValueOnce(new ApiError(409, 'possible_duplicate'))
      .mockResolvedValue({
        activityId: 'a1',
        kcal: 100,
        brokenRecords: [],
        badges: [],
        coins: NO_COINS,
      });
    await submitGpx();

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(zhTW.record.duplicateDescription)).toBeInTheDocument();
    expect(create.mock.calls[0][0].confirmDuplicate).toBe(false);
    await userEvent.click(within(dialog).getByRole('button', { name: zhTW.record.importAnyway }));

    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls[1][0]).toMatchObject({ source: 'gpx', confirmDuplicate: true });
    expect(create.mock.calls[1][0].file).toBeInstanceOf(File);
  });

  it('AC-REC-06 匯入可能重複時選「取消」不再送出', async () => {
    const create = vi
      .spyOn(activityApi, 'createActivity')
      .mockRejectedValue(new ApiError(409, 'possible_duplicate'));
    await submitGpx();

    const dialog = await screen.findByRole('dialog');
    await screen.findByText(zhTW.record.duplicateDescription);
    await userEvent.click(within(dialog).getByRole('button', { name: zhTW.record.cancel }));

    expect(create).toHaveBeenCalledTimes(1);
  });

  it('AC-REC-04 後端回報檔案毀損或過大時顯示原因', async () => {
    vi.spyOn(activityApi, 'createActivity').mockRejectedValue(new ApiError(422, 'invalid_gpx'));
    await submitGpx();

    expect(await screen.findByText(zhTW.record.importFailed.invalid_gpx)).toBeInTheDocument();
  });

  it('大檔上傳中提示要等約 30 秒', async () => {
    vi.spyOn(activityApi, 'createActivity').mockReturnValue(new Promise(() => {}));
    renderPage();
    await pickSource(zhTW.detail.source.manual, zhTW.detail.source.gpx);
    const big = new File([trackFile], 'big.gpx');
    Object.defineProperty(big, 'size', { value: 16 * 1024 * 1024 });
    // 讀檔前會先檢查大小，所以用假的 size 只騙過大檔提示，內容仍是有效的 GPX
    await userEvent.upload(screen.getByTestId('source-file'), big);
    await screen.findByText('2026.12.05 07:00');
    await userEvent.click(createButton());
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: zhTW.record.create }),
    );

    expect(await screen.findByText(zhTW.record.largeFileWait)).toBeInTheDocument();
    // 送出後無法中斷，取消鈕停用，避免使用者關掉視窗又重送
    expect(
      within(screen.getByRole('dialog')).getByRole('button', { name: zhTW.record.cancel }),
    ).toBeDisabled();
  });

  it('FR-REC-24 未超過 15 MB 的檔案上傳中不顯示等待提示', async () => {
    vi.spyOn(activityApi, 'createActivity').mockReturnValue(new Promise(() => {}));
    renderPage();
    await pickSource(zhTW.detail.source.manual, zhTW.detail.source.gpx);
    const medium = new File([trackFile], 'medium.gpx');
    Object.defineProperty(medium, 'size', { value: 14 * 1024 * 1024 });
    await userEvent.upload(screen.getByTestId('source-file'), medium);
    await screen.findByText('2026.12.05 07:00');
    await userEvent.click(createButton());
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: zhTW.record.create }),
    );

    expect(screen.queryByText(zhTW.record.largeFileWait)).not.toBeInTheDocument();
  });

  it('換回手動輸入時解除鎖定', async () => {
    renderPage();
    await pickSource(zhTW.detail.source.manual, zhTW.detail.source.gpx);
    await userEvent.upload(screen.getByTestId('source-file'), trackFile);
    await screen.findByText('2026.12.05 07:00');

    await pickSource(zhTW.detail.source.gpx, zhTW.detail.source.manual);

    expect(screen.queryByText('2026.12.05 07:00')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /距離/ })).toHaveValue('');
  });

  it('檔案讀不出來時顯示原因，不能建立', async () => {
    renderPage();
    await pickSource(zhTW.detail.source.manual, zhTW.detail.source.gpx);

    await userEvent.upload(screen.getByTestId('source-file'), new File(['<gpx>'], 'bad.gpx'));

    expect(await screen.findByRole('alert')).toHaveTextContent(zhTW.record.importError.broken);
    expect(createButton()).toBeDisabled();
  });

  it('計時帶入的運動類型鎖住，不能切換', () => {
    renderPage([timed]);

    expect(screen.getByText(fields.type)).toBeInTheDocument();
    expect(screen.getByText(zhTW.activityType.run)).toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('計時帶入後建立：結算頁顯示回應裡取得的徽章', async () => {
    vi.spyOn(activityApi, 'createActivity').mockResolvedValue({
      activityId: 'sample-1',
      kcal: 258,
      brokenRecords: [],
      badges: [
        { badgeId: 'run-100km', action: 'grant' },
        { badgeId: 'calories-300', action: 'revoke' },
      ],
      coins: NO_COINS,
    });
    renderPage([timed]);
    await typeDistance();
    await userEvent.click(createButton());
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: zhTW.record.create }),
    );

    expect(
      await screen.findByRole('dialog', { name: zhTW.badge.earnedOverlay.intro }),
    ).toBeInTheDocument();
    // 撤銷的不算新徽章
    expect(screen.getByText('跑步 100 公里')).toBeInTheDocument();
    expect(screen.queryByText('累計 300 大卡')).not.toBeInTheDocument();
  });

  it('AC-TRD-04 計時帶入後建立：結算頁列出這筆打破的個人紀錄', async () => {
    vi.spyOn(activityApi, 'createActivity').mockResolvedValue({
      activityId: 'sample-1',
      kcal: 258,
      brokenRecords: ['longestDistance', 'fastest5kRun'],
      // 打破之前的舊數值：距離 3200 公尺、5 公里 1500 秒
      previousRecords: { longestDistance: 3200, fastest5kRun: 1500 },
      badges: [],
      coins: NO_COINS,
    });
    renderPage([timed]);
    await typeDistance();
    await userEvent.click(createButton());
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: zhTW.record.create }),
    );

    expect(
      await screen.findByRole('heading', { name: zhTW.workout.brokenRecordsTitle }),
    ).toBeInTheDocument();
    expect(screen.getByText(zhTW.trends.recordNames.distance)).toBeInTheDocument();
    expect(screen.getByText(zhTW.trends.recordNames.fastest5k)).toBeInTheDocument();
    expect(screen.queryByText(zhTW.trends.recordNames.duration)).not.toBeInTheDocument();
    // 每一列中間是舊數值
    expect(screen.getByText('3.20 km')).toBeInTheDocument();
    expect(screen.getByText('25:00')).toBeInTheDocument();
  });

  it('AC-TRD-08 計時帶入後建立：沒有打破紀錄（例如第一筆）時結算頁不顯示破紀錄', async () => {
    vi.spyOn(activityApi, 'createActivity').mockResolvedValue({
      activityId: 'sample-1',
      kcal: 258,
      brokenRecords: [],
      badges: [],
      coins: NO_COINS,
    });
    renderPage([timed]);
    await typeDistance();
    await userEvent.click(createButton());
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: zhTW.record.create }),
    );

    expect(await screen.findByText(zhTW.workout.resultTitle)).toBeInTheDocument();
    expect(screen.queryByText(zhTW.workout.brokenRecordsTitle)).not.toBeInTheDocument();
  });

  it('AC-COIN-12 計時帶入後建立：結算頁顯示獲得 15 個與運動獎勵 10、目標獎勵 5', async () => {
    vi.spyOn(activityApi, 'createActivity').mockResolvedValue({
      activityId: 'sample-1',
      kcal: 258,
      brokenRecords: [],
      badges: [],
      coins: {
        items: [
          { type: 'activity', amount: 10 },
          { type: 'daily_goal', amount: 5 },
        ],
        isTooOld: false,
      },
    });
    renderPage([timed]);
    await typeDistance();
    await userEvent.click(createButton());
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: zhTW.record.create }),
    );

    const coins = zhTW.workout.coins;
    const section = (await screen.findByText(coins.earned(15))).closest('section')!;
    expect(within(section).getByText(coins.reasons.activity).parentElement).toHaveTextContent(
      '+10',
    );
    expect(within(section).getByText(coins.reasons.daily_goal).parentElement).toHaveTextContent(
      '+5',
    );
  });

  it('AC-COIN-52 計時帶入後建立：結算頁依序列出運動獎勵 10、目標獎勵 5、每週目標獎勵 10，共 25 個', async () => {
    vi.spyOn(activityApi, 'createActivity').mockResolvedValue({
      activityId: 'sample-1',
      kcal: 258,
      brokenRecords: [],
      badges: [],
      coins: {
        items: [
          { type: 'activity', amount: 10 },
          { type: 'daily_goal', amount: 5 },
          { type: 'weekly_goal', amount: 10 },
        ],
        isTooOld: false,
      },
    });
    renderPage([timed]);
    await typeDistance();
    await userEvent.click(createButton());
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: zhTW.record.create }),
    );

    const section = (await screen.findByText(zhTW.workout.coins.earned(25))).closest('section')!;
    expect(
      within(section)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['運動獎勵+10', '目標獎勵+5', '每週目標獎勵+10']);
  });

  it('計時帶入後建立：沒有獲得荷包蛋時結算頁不顯示荷包蛋', async () => {
    vi.spyOn(activityApi, 'createActivity').mockResolvedValue({
      activityId: 'sample-1',
      kcal: 258,
      brokenRecords: [],
      badges: [],
      coins: NO_COINS,
    });
    renderPage([timed]);
    await typeDistance();
    await userEvent.click(createButton());
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: zhTW.record.create }),
    );

    expect(await screen.findByText(zhTW.workout.resultTitle)).toBeInTheDocument();
    expect(screen.queryByText(zhTW.workout.coins.title)).not.toBeInTheDocument();
    expect(screen.queryByText(/荷包蛋/)).not.toBeInTheDocument();
  });

  it('計時帶入後按取消，回到選擇運動頁', async () => {
    renderPage([timed]);

    await userEvent.click(screen.getByRole('button', { name: zhTW.record.cancel }));
    expect(screen.getByText('選擇頁')).toBeInTheDocument();
  });

  it('路由 state 格式不對時用原本的預設值', () => {
    renderPage([{ pathname: '/record/new', state: { activityType: 'swim' } }]);

    expect(fieldButton(fields.end)).toHaveTextContent('07:46');
  });
});

// #208：GPS 紀錄上傳的是暫存的原始開始時間（有秒與毫秒），結算頁要和已存的這筆對上，不能算兩次
describe('建立紀錄頁：GPS 紀錄的結算頁', () => {
  it('完成冒險的今日運動目標不把已存的這筆再加一次', async () => {
    const startedAt = Date.parse('2026-12-09T23:00:37.412Z');
    const durationSec = 20 * 60 + 28;
    vi.spyOn(userApi, 'getProfile').mockResolvedValue({
      id: 'u1',
      nickname: '小跑',
      dailyGoalMinutes: 15,
    } as Profile);
    vi.spyOn(recordingDraft, 'uploadDraft').mockResolvedValue({
      activityId: 'a1',
      kcal: 418,
      badges: [],
      brokenRecords: [],
    } as never);
    // 伺服器存的是原始開始時間，當天只有這一筆
    vi.spyOn(activityApi, 'getActivities').mockResolvedValue({
      items: [{ id: 'a1', startedAt, endedAt: startedAt + durationSec * 1000 }] as never,
      nextCursor: null,
    });
    renderPage([
      {
        pathname: '/record/new',
        state: {
          activityType: 'run',
          startedAt,
          durationSec,
          gps: {
            draftId: 'd1',
            endedAt: startedAt + durationSec * 1000,
            distanceM: 3370,
            ascentM: null,
          },
        },
      },
    ]);

    await userEvent.click(createButton());
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: zhTW.record.create }),
    );

    expect(await screen.findByText('已達成 20 / 15 分鐘')).toBeInTheDocument();
  });
});
