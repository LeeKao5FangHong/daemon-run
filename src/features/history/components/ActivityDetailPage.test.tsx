import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/apiError';
import { getToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { activityApi } from '../api';
import type { ActivityDetail } from '../types';
import { ActivityDetailPage } from './ActivityDetailPage';

const START = Date.parse('2026-12-10T23:00:00Z');

function at(sec: number) {
  return START + sec * 1000;
}

// 規格範例：跑步 1920 秒、4800 m、35.4 m、257.6 大卡，體重 60 kg
function run(overrides: Partial<ActivityDetail> = {}): ActivityDetail {
  return {
    tagNames: [],
    version: 1,
    edits: [],
    id: 'a1',
    type: 'run',
    startedAt: START,
    endedAt: at(1920),
    localDate: '2026-12-10',
    distanceM: 4800,
    avgSpeedMps: 2.5,
    kcal: 257.6,
    isHidden: false,
    title: '黃昏的跑步',
    mood: 'happy',
    note: '補水充足',
    route: [
      { lat: 25.0868, lng: 121.5226 },
      { lat: 25.0878, lng: 121.5246 },
    ],
    source: 'healthkit',
    movingSec: 1920,
    ascentM: 35.4,
    weightKg: 60,
    kcalBreakdown: [
      { minKmh: null, maxKmh: 9, met: 8, durationSec: 1200, kcal: 160 },
      { minKmh: 9, maxKmh: 12, met: 9.8, durationSec: 600, kcal: 97.6 },
    ],
    segments: [
      { idx: 1, startAt: at(0), endAt: at(1200), status: 'counted' },
      { idx: 2, startAt: at(1200), endAt: at(1320), status: 'over_speed' },
    ],
    ...overrides,
  };
}

function ride(): ActivityDetail {
  return run({
    id: 'a2',
    type: 'ride',
    title: '白天的自行車',
    mood: null,
    note: null,
    route: null,
    movingSec: 1800,
    distanceM: 9000,
    avgSpeedMps: 5,
    ascentM: null,
    kcal: 102,
    segments: [{ idx: 1, startAt: at(0), endAt: at(1800), status: 'counted' }],
  });
}

// 依標籤取得數據卡中的某一項
function statOf(label: string) {
  const stat = screen.getByText(label).closest<HTMLElement>('[data-stat]');
  if (!stat) throw new Error(`找不到數據 ${label}`);
  return within(stat);
}

function renderPage(id = 'a1', entries?: string[], index?: number) {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={entries ?? [`/history/${id}`]} initialIndex={index}>
        <Routes>
          <Route
            path="/history/:activityId"
            element={<ActivityDetailPage renderEditor={() => <p>編輯表單</p>} />}
          />
          <Route path="/history" element={<ListMarker />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function ListMarker() {
  const { search } = useLocation();
  return <p>{`列表頁${search}`}</p>;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe('AC-DTL-01 詳情的基本數據', () => {
  it('跑步顯示標題、類型、日期時間、距離、時間、配速、熱量、爬升、備註與來源', async () => {
    // 日期時間依瀏覽器時區顯示
    vi.stubEnv('TZ', 'Asia/Taipei');
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage();

    expect(await screen.findByRole('heading', { name: '黃昏的跑步' })).toBeInTheDocument();
    expect(screen.getByText(zhTW.activityType.run)).toBeInTheDocument();
    expect(screen.getByText('2026.12.11 07:00 - 07:32')).toBeInTheDocument();
    const stats = zhTW.detail.stats;
    expect(statOf(stats.distance).getByText('4.80')).toBeInTheDocument();
    expect(statOf(stats.time).getByText('0:32:00')).toBeInTheDocument();
    expect(statOf(stats.pace).getByText('6\'40"')).toBeInTheDocument();
    expect(statOf(stats.kcal).getByText('258')).toBeInTheDocument();
    expect(statOf(stats.ascent).getByText('35')).toBeInTheDocument();
    expect(screen.getByText('補水充足')).toBeInTheDocument();
    expect(screen.getByText('資料來源：Apple Watch')).toBeInTheDocument();
  });

  it('自行車顯示速度；沒有爬升、備註的選填資料整項不顯示', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(ride());
    renderPage('a2');

    await screen.findByRole('heading', { name: '白天的自行車' });
    const stats = zhTW.detail.stats;
    expect(statOf(stats.distance).getByText('9.00')).toBeInTheDocument();
    expect(statOf(stats.speed).getByText('18.0')).toBeInTheDocument();
    expect(screen.queryByText(stats.pace)).not.toBeInTheDocument();
    expect(statOf(stats.kcal).getByText('102')).toBeInTheDocument();
    expect(statOf(stats.time).getByText('0:30:00')).toBeInTheDocument();
    expect(screen.queryByText(stats.ascent)).not.toBeInTheDocument();
    expect(screen.queryByText(zhTW.detail.note)).not.toBeInTheDocument();
    expect(screen.queryByText(zhTW.stat.empty)).not.toBeInTheDocument();
  });

  it('沒有距離時距離與配速都不顯示，時間與熱量照常顯示', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(
      run({ distanceM: null, avgSpeedMps: null }),
    );
    renderPage();

    await screen.findByRole('heading', { name: '黃昏的跑步' });
    expect(screen.queryByText(zhTW.detail.stats.distance)).not.toBeInTheDocument();
    expect(screen.queryByText(zhTW.detail.stats.pace)).not.toBeInTheDocument();
    expect(statOf(zhTW.detail.stats.time).getByText('0:32:00')).toBeInTheDocument();
    expect(statOf(zhTW.detail.stats.kcal).getByText('258')).toBeInTheDocument();
  });

  it('依網址的 id 要求紀錄', async () => {
    const spy = vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage('a1');

    await screen.findByRole('heading', { name: '黃昏的跑步' });
    expect(spy).toHaveBeenCalledWith('a1');
  });

  it('按「刪除」先跳出警告提示窗，取消後留在本頁', async () => {
    const remove = vi.spyOn(activityApi, 'deleteActivities').mockResolvedValue(undefined);
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: zhTW.detail.delete }));
    const dialog = await screen.findByRole('dialog', { name: zhTW.detail.deleteTitle });
    expect(within(dialog).getByText(zhTW.history.deleteDescription)).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole('button', { name: zhTW.history.cancel }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(remove).not.toHaveBeenCalled();
  });

  it('在提示窗確認刪除後，刪掉這筆並回到列表', async () => {
    const remove = vi.spyOn(activityApi, 'deleteActivities').mockResolvedValue(undefined);
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: zhTW.detail.delete }));
    const dialog = await screen.findByRole('dialog', { name: zhTW.detail.deleteTitle });
    await userEvent.click(within(dialog).getByRole('button', { name: zhTW.history.delete }));

    expect(remove).toHaveBeenCalledWith(['a1']);
    expect(await screen.findByText('列表頁')).toBeInTheDocument();
    expect(getToast()).toBe(zhTW.toast.deleted);
  });

  it('按「編輯紀錄」原地換成編輯表單，返回只離開編輯', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: zhTW.detail.edit }));
    expect(screen.getByText('編輯表單')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: zhTW.detail.delete })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: zhTW.nav.back }));

    expect(screen.getByRole('button', { name: zhTW.detail.delete })).toBeInTheDocument();
  });

  it('頁面上的按鈕按下都有卡片彈跳回饋', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage();

    await screen.findByRole('heading', { name: '黃昏的跑步' });
    const controls = [
      screen.getByRole('button', { name: zhTW.nav.back }),
      screen.getByRole('button', { name: zhTW.detail.delete }),
      screen.getByRole('button', { name: zhTW.detail.edit }),
    ];
    for (const control of controls) expect(control).toHaveClass('press-bounce');
  });
});

describe('FR-HIST-09 詳情顯示標籤', () => {
  it('標籤接在標題後面，沒有標籤時不出現標籤區', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run({ tagNames: ['晨跑', '河濱'] }));
    renderPage();

    await screen.findByRole('heading', { name: '黃昏的跑步' });
    const list = screen.getByRole('list', { name: zhTW.detail.tags });
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['#晨跑', '#河濱']);
  });

  it('沒有標籤時不顯示標籤列表', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage();

    await screen.findByRole('heading', { name: '黃昏的跑步' });
    expect(screen.queryByRole('list', { name: zhTW.detail.tags })).not.toBeInTheDocument();
  });
});

describe('必填資料卡可點擊複製', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'clipboard');
  });

  it('點擊後複製「標題 數值」每項一行，並顯示「已複製成功」', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage();

    await userEvent.click(
      await screen.findByRole('button', { name: new RegExp(zhTW.detail.stats.distance) }),
    );

    expect(writeText).toHaveBeenCalledTimes(1);
    const text = writeText.mock.calls[0][0] as string;
    expect(text).toContain(`${zhTW.detail.stats.distance} 4.80 km`);
    expect(text).toContain(`${zhTW.detail.stats.time} 0:32:00`);
    expect(text.split('\n').length).toBeGreaterThanOrEqual(4);
    expect(await screen.findByRole('status')).toHaveTextContent(zhTW.detail.copied);
  });

  it('沒有的選填資料不會出現在複製內容裡', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue({ ...run(), ascentM: null });
    renderPage();

    await userEvent.click(
      await screen.findByRole('button', { name: new RegExp(zhTW.detail.stats.distance) }),
    );
    expect(writeText.mock.calls[0][0]).not.toContain(zhTW.detail.stats.ascent);
  });

  it('複製失敗時顯示「複製失敗」', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    });
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage();

    await userEvent.click(
      await screen.findByRole('button', { name: new RegExp(zhTW.detail.stats.distance) }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(zhTW.detail.copyFailed);
  });
});

describe('詳情頁的返回', () => {
  it('從列表進入時回上一頁，保留列表的排序與檢視參數', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage('a1', ['/history?sort=kcalDesc&view=grid', '/history/a1'], 1);

    await userEvent.click(await screen.findByRole('button', { name: zhTW.nav.back }));
    expect(await screen.findByText('列表頁?sort=kcalDesc&view=grid')).toBeInTheDocument();
  });

  it('直接開啟詳情網址時回列表', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: zhTW.nav.back }));
    expect(await screen.findByText('列表頁')).toBeInTheDocument();
  });

  it('載入中也能返回，頁首先顯示「紀錄詳情」', async () => {
    vi.spyOn(activityApi, 'getActivity').mockReturnValue(new Promise(() => {}));
    renderPage();

    expect(screen.getByRole('heading', { name: zhTW.detail.title })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: zhTW.nav.back })).toBeInTheDocument();
  });
});

describe('詳情頁的分享', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'share');
    Reflect.deleteProperty(navigator, 'clipboard');
  });

  it('點分享按鈕展開選單，可分享到其他 App', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage();

    const button = await screen.findByRole('button', { name: zhTW.detail.share });
    expect(screen.queryByRole('list', { name: zhTW.detail.shareMenu })).not.toBeInTheDocument();
    await userEvent.click(button);
    expect(screen.getByRole('list', { name: zhTW.detail.shareMenu })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: zhTW.detail.shareToApp }));
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: window.location.href }));
    expect(screen.queryByRole('list', { name: zhTW.detail.shareMenu })).not.toBeInTheDocument();
  });

  it('分享選單沒有「複製連結」，瀏覽器不支援分享時只剩下載成 PDF', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: zhTW.detail.share }));
    expect(screen.queryByRole('button', { name: zhTW.detail.copyLink })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: zhTW.detail.shareToApp })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: zhTW.detail.downloadPdf })).toBeInTheDocument();
  });

  it('「下載成 PDF」會開啟列印視窗並收起選單', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: zhTW.detail.share }));
    await userEvent.click(screen.getByRole('button', { name: zhTW.detail.downloadPdf }));
    expect(print).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('list', { name: zhTW.detail.shareMenu })).not.toBeInTheDocument();
  });

  it('按 Esc 或點選單外面會收起選單', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: zhTW.detail.share }));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('list', { name: zhTW.detail.shareMenu })).not.toBeInTheDocument();
  });

  it('載入中也看得到分享按鈕', () => {
    vi.spyOn(activityApi, 'getActivity').mockReturnValue(new Promise(() => {}));
    renderPage();

    expect(screen.getByRole('button', { name: zhTW.detail.share })).toBeInTheDocument();
  });
});

describe('運動心情與列表一致', () => {
  it('只顯示選擇的心情，並且在標題那一行的右側', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage();

    const title = await screen.findByRole('heading', { name: '黃昏的跑步' });
    const mood = screen.getByText(zhTW.history.mood.happy);
    expect(title.closest('div')?.parentElement?.parentElement).toContainElement(mood);
    expect(screen.queryByText(zhTW.history.mood.neutral)).not.toBeInTheDocument();
    expect(screen.queryByText(zhTW.history.mood.sad)).not.toBeInTheDocument();
  });

  it('沒有心情時不顯示任何心情', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(ride());
    renderPage('a2');

    await screen.findByRole('heading', { name: '白天的自行車' });
    for (const name of Object.values(zhTW.history.mood)) {
      expect(screen.queryByText(name)).not.toBeInTheDocument();
    }
  });
});

describe('FR-DTL-06 路線地圖（假軌跡）', () => {
  it('有軌跡的紀錄顯示路線地圖', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage();

    expect(await screen.findByRole('region', { name: zhTW.detail.routeMap })).toBeInTheDocument();
  });

  it('沒有軌跡（手動輸入）的紀錄不顯示地圖', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(ride());
    renderPage('a2');

    await screen.findByRole('heading', { name: '白天的自行車' });
    expect(screen.queryByRole('region', { name: zhTW.detail.routeMap })).not.toBeInTheDocument();
  });
});

describe('備註下方的分隔線', () => {
  it('分隔線在備註卡片裡，透明度 30%', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage();

    const card = (await screen.findByRole('heading', { name: zhTW.detail.note })).closest(
      'section',
    );
    expect(within(card as HTMLElement).getByRole('separator')).toHaveClass('border-primary/30');
  });

  it('沒有備註時整張卡片與分隔線都不顯示', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(ride());
    renderPage('a2');

    await screen.findByRole('heading', { name: '白天的自行車' });
    expect(screen.queryByRole('separator')).not.toBeInTheDocument();
  });
});

describe('AC-KCAL-07 熱量明細', () => {
  it('兩個跑步區間顯示 160、98，合計 258 大卡，體重 60 kg', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage();

    const table = await screen.findByRole('table', { name: zhTW.detail.breakdown.title });
    const [, below, between, weight, total] = within(table).getAllByRole('row');

    expect(within(below).getByText('9 km/h 以下')).toBeInTheDocument();
    expect(within(below).getByText('20')).toBeInTheDocument();
    expect(within(below).getByText('8')).toBeInTheDocument();
    expect(within(below).getByText('160')).toBeInTheDocument();
    expect(within(between).getByText('9–12 km/h')).toBeInTheDocument();
    expect(within(between).getByText('10')).toBeInTheDocument();
    expect(within(between).getByText('9.8')).toBeInTheDocument();
    expect(within(between).getByText('98')).toBeInTheDocument();
    expect(within(weight).getByText('60 kg')).toBeInTheDocument();
    expect(within(total).getByText('258')).toBeInTheDocument();
  });

  it('合計取自紀錄的熱量，不是各列加總', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run({ kcal: 300 }));
    renderPage();

    const table = await screen.findByRole('table', { name: zhTW.detail.breakdown.title });
    const rows = within(table).getAllByRole('row');
    expect(within(rows[rows.length - 1]).getByText('300')).toBeInTheDocument();
  });

  it('只有下限的區間寫「以上」，分鐘有小數時顯示 1 位', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(
      run({ kcalBreakdown: [{ minKmh: 12, maxKmh: null, met: 11, durationSec: 90, kcal: 16.5 }] }),
    );
    renderPage();

    const table = await screen.findByRole('table', { name: zhTW.detail.breakdown.title });
    expect(within(table).getByText('12 km/h 以上')).toBeInTheDocument();
    expect(within(table).getByText('1.5')).toBeInTheDocument();
  });
});

describe('AC-DTL-02 未計入的區段', () => {
  it('跑步超速區段灰色顯示 0:20:00–0:22:00 與原因，已計入的不列出', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage();

    const section = await screen.findByRole('region', { name: zhTW.detail.segments.title });
    const items = within(section).getAllByRole('listitem');
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent('0:20:00–0:22:00');
    expect(items[0]).toHaveTextContent('這段速度超過跑步上限，未計入');
    expect(items[0]).toHaveClass('bg-disabled-soft');
  });

  it('健走、自行車替換活動名稱', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(
      run({ type: 'walk', segments: run().segments }),
    );
    renderPage();
    expect(await screen.findByText('這段速度超過健走上限，未計入')).toBeInTheDocument();
    cleanup();

    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(
      run({ type: 'ride', segments: run().segments }),
    );
    renderPage();
    expect(await screen.findByText('這段速度超過自行車上限，未計入')).toBeInTheDocument();
  });

  it('閒置區段顯示沒有移動的原因', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(
      run({ segments: [{ idx: 1, startAt: at(60), endAt: at(120), status: 'idle' }] }),
    );
    renderPage();

    expect(await screen.findByText('這段沒有移動，未計入')).toBeInTheDocument();
    expect(screen.getByText('0:01:00–0:02:00')).toBeInTheDocument();
  });

  it('AC-REC-21 GPS 訊號中斷的區段灰色顯示並說明原因', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(
      run({ segments: [{ idx: 1, startAt: at(300), endAt: at(420), status: 'signal_lost' }] }),
    );
    renderPage();

    const item = await screen.findByText('GPS 訊號中斷');
    expect(item.closest('li')).toHaveClass('bg-disabled-soft');
    expect(item.closest('li')).toHaveTextContent('0:05:00–0:07:00');
  });

  it('時間相接且原因相同的區段併成一列，清單預設收合並顯示總時間', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(
      run({
        segments: [
          { idx: 1, startAt: at(60), endAt: at(120), status: 'idle' },
          { idx: 2, startAt: at(120), endAt: at(180), status: 'idle' },
          { idx: 3, startAt: at(180), endAt: at(240), status: 'signal_lost' },
          { idx: 4, startAt: at(300), endAt: at(360), status: 'signal_lost' },
        ],
      }),
    );
    renderPage();

    const section = await screen.findByRole('region', { name: zhTW.detail.segments.title });
    const items = within(section).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('0:01:00–0:03:00');
    expect(section.querySelector('details')).not.toHaveAttribute('open');
    expect(within(section).getByText('共 0:04:00')).toBeInTheDocument();
  });

  it('全部計入時整個段落不顯示', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(ride());
    renderPage('a2');

    await screen.findByText('0:30:00');
    expect(
      screen.queryByRole('region', { name: zhTW.detail.segments.title }),
    ).not.toBeInTheDocument();
  });
});

describe('AC-DTL-04 找不到的紀錄', () => {
  it('404 顯示「找不到這筆紀錄」與回列表連結，只請求一次', async () => {
    const spy = vi
      .spyOn(activityApi, 'getActivity')
      .mockRejectedValue(new ApiError(404, 'not_found'));
    renderPage('other-user');

    expect(await screen.findByText(zhTW.detail.notFoundTitle)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: zhTW.detail.backToHistory })).toHaveAttribute(
      'href',
      '/history',
    );
    expect(screen.queryByText(zhTW.state.errorTitle)).not.toBeInTheDocument();
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

describe('NFR-COM-08 載入與失敗', () => {
  it('超過 300 ms 才顯示骨架', async () => {
    vi.useFakeTimers();
    vi.spyOn(activityApi, 'getActivity').mockReturnValue(new Promise(() => {}));
    renderPage();

    expect(screen.queryByText(zhTW.state.loading)).not.toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(301);
    });
    expect(screen.getByText(zhTW.state.loading)).toBeInTheDocument();
  });

  it('其他錯誤重試一次後顯示一般用語，按「重試」後顯示紀錄', async () => {
    const spy = vi
      .spyOn(activityApi, 'getActivity')
      .mockRejectedValueOnce(new ApiError(500, 'unknown'))
      .mockRejectedValueOnce(new ApiError(500, 'unknown'))
      .mockResolvedValue(run());
    renderPage();

    expect(await screen.findByText(zhTW.state.errorTitle)).toBeInTheDocument();
    expect(spy).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(/500|unknown/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: zhTW.state.retry }));
    await waitFor(() => expect(screen.getByText('0:32:00')).toBeInTheDocument());
  });

  it('網路失敗時以一般用語提示並提供重試，不顯示錯誤碼', async () => {
    vi.spyOn(activityApi, 'getActivity').mockRejectedValue(new ApiError(0, 'network'));
    renderPage();

    expect(await screen.findByText(zhTW.state.errorTitle)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: zhTW.state.retry })).toBeInTheDocument();
    expect(screen.queryByText(/network/)).not.toBeInTheDocument();
  });
});

describe('隱藏與編修紀錄（#36）', () => {
  it('AC-EDIT-05 可隱藏與取消隱藏，帶目前版本', async () => {
    const get = vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run({ version: 3 }));
    const set = vi.spyOn(activityApi, 'setHidden').mockResolvedValue();
    renderPage();
    const hideButton = await screen.findByRole('button', { name: zhTW.detail.hide });
    get.mockResolvedValue(run({ version: 4, isHidden: true }));
    await userEvent.click(hideButton);

    expect(set).toHaveBeenCalledWith('a1', true, 3);
    await userEvent.click(await screen.findByRole('button', { name: zhTW.detail.unhide }));
    expect(set).toHaveBeenLastCalledWith('a1', false, 4);
  });

  it('AC-DTL-03 有編修過顯示「已編輯」；選單連到 ?edits=1 時用面板顯示改前改後，可關閉', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(
      run({
        edits: [
          {
            id: 'e1',
            editedAt: START,
            changes: [{ field: 'type', before: 'walk', after: 'run' }],
          },
        ],
      }),
    );
    renderPage('a1', ['/history/a1?edits=1']);

    expect(await screen.findByText(zhTW.detail.edited)).toBeInTheDocument();
    const sheet = await screen.findByRole('dialog', { name: zhTW.detail.editHistory });
    expect(within(sheet).getByText(/運動類型：健走 → 跑步/)).toBeVisible();

    await userEvent.click(
      within(sheet).getByRole('button', { name: zhTW.detail.editHistoryClose }),
    );
    expect(screen.queryByRole('dialog', { name: zhTW.detail.editHistory })).not.toBeInTheDocument();
  });

  it('沒有編修過時，面板顯示還沒有編修紀錄', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage('a1', ['/history/a1?edits=1']);
    expect(await screen.findByText(zhTW.detail.noEdits)).toBeInTheDocument();
  });

  it('已隱藏的紀錄在「已編輯」左邊顯示「已隱藏」，沒隱藏就不顯示', async () => {
    const edit = {
      id: 'e1',
      editedAt: START,
      changes: [{ field: 'type', before: 'walk', after: 'run' }],
    };
    const get = vi
      .spyOn(activityApi, 'getActivity')
      .mockResolvedValue(run({ isHidden: true, edits: [edit] }));
    const { unmount } = renderPage();

    const hidden = await screen.findByText(zhTW.history.hidden);
    const edited = screen.getByText(zhTW.detail.edited);
    expect(hidden.compareDocumentPosition(edited) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    unmount();

    get.mockResolvedValue(run({ edits: [edit] }));
    renderPage();
    await screen.findByText(zhTW.detail.edited);
    expect(screen.queryByText(zhTW.history.hidden)).not.toBeInTheDocument();
  });

  it('沒編修過不顯示「已編輯」', async () => {
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue(run());
    renderPage();
    await screen.findByRole('heading', { name: '黃昏的跑步' });
    expect(screen.queryByText(zhTW.detail.edited)).not.toBeInTheDocument();
  });
});
