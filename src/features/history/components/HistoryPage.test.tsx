import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { zhTW } from '@/locales/zh-TW';
import { scrollToBottom, setIntersecting } from '@/test/intersection';

import { activityApi } from '../api';
import type { ActivitySummary } from '../types';
import { HistoryPage } from './HistoryPage';

function selectButton() {
  return screen.getByRole('button', { name: zhTW.history.select });
}

function recordToggle(title: string) {
  return screen.getByRole('button', { name: new RegExp(`^${zhTW.history.selectRecord(title)}`) });
}

function isSortMenuOpen() {
  return screen.queryByRole('list', { name: zhTW.history.sortMenu }) !== null;
}

function sortButton() {
  return screen.getByRole('button', { name: new RegExp(`^${zhTW.history.sortBy}`) });
}

// 滑到底後會停留約 1 秒才載入下一批
const WAIT = { timeout: 3000 };

function activity(overrides: Partial<ActivitySummary> = {}): ActivitySummary {
  return {
    id: 'a1',
    type: 'run',
    startedAt: Date.parse('2026-12-10T23:00:00Z'),
    endedAt: Date.parse('2026-12-10T23:32:00Z'),
    distanceM: 4800,
    avgSpeedMps: 2.5,
    kcal: 257.6,
    isHidden: false,
    title: '黃昏的跑步',
    mood: null,
    ...overrides,
  };
}

const activityOn = (id: string, date: string) =>
  activity({
    id,
    title: id,
    startedAt: Date.parse(`${date}T01:00:00Z`),
    endedAt: Date.parse(`${date}T02:00:00Z`),
  });

function renderPage(url = '/history') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/history/:activityId" element={<p>詳情頁</p>} />
          <Route path="/record/new" element={<p>新增紀錄頁</p>} />
          <Route
            path="/"
            element={
              <>
                <p>首頁內容</p>
                <Link to="/history">回到紀錄</Link>
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function findRecords() {
  const list = await screen.findByRole('list', { name: zhTW.history.listLabel });
  return within(list).getAllByRole('link');
}

function manyActivities(count: number): ActivitySummary[] {
  return Array.from({ length: count }, (_, index) => activity({ id: `a${index + 1}` }));
}

// 依游標分批回傳，每批 20 筆
function mockPages(items: ActivitySummary[]) {
  return vi.spyOn(activityApi, 'getActivities').mockImplementation(async ({ cursor }) => {
    const start = Number(cursor ?? 0);
    const end = start + 20;
    return { items: items.slice(start, end), nextCursor: end < items.length ? String(end) : null };
  });
}

// 模擬後端的篩選條件
function mockFiltered(items: (ActivitySummary & { tagIds?: string[] })[]) {
  return vi
    .spyOn(activityApi, 'getActivities')
    .mockImplementation(async ({ type, tagIds, includeHidden }) => ({
      items: items.filter(
        (item) =>
          (type === null || item.type === type) &&
          (includeHidden || !item.isHidden) &&
          (tagIds.length === 0 || (item.tagIds ?? []).some((id) => tagIds.includes(id))),
      ),
      nextCursor: null,
    }));
}

async function findCards() {
  const grid = await screen.findByRole('list', { name: zhTW.history.gridLabel });
  return within(grid).getAllByRole('link');
}

beforeEach(() => {
  vi.stubEnv('TZ', 'Asia/Taipei');
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('歷史列表', () => {
  it('AC-HIST-01 每筆依設計稿顯示數值，順序照回傳的新到舊，並連到詳情', async () => {
    vi.spyOn(activityApi, 'getActivities').mockResolvedValue({
      items: [
        activity({
          id: 'ride',
          type: 'ride',
          title: '白天的自行車',
          startedAt: Date.parse('2026-12-14T23:49:00Z'),
          endedAt: Date.parse('2026-12-15T07:48:00Z'),
          distanceM: 86400,
          avgSpeedMps: 5,
          kcal: 102,
        }),
        activity({ id: 'run' }),
        activity({
          id: 'walk',
          type: 'walk',
          title: '白天的健走',
          startedAt: Date.parse('2026-12-03T23:30:00Z'),
          endedAt: Date.parse('2026-12-04T00:00:00Z'),
          distanceM: null,
          avgSpeedMps: null,
          kcal: 90,
        }),
      ],
      nextCursor: null,
    });
    renderPage();

    const [ride, run, walk] = await findRecords();

    expect(ride).toHaveAttribute('href', '/history/ride');
    expect(ride).toHaveTextContent('白天的自行車');
    expect(ride).toHaveTextContent('102 kcal｜18.0 km/h');
    expect(ride).toHaveTextContent(zhTW.activityType.ride);
    expect(ride).toHaveTextContent('2026.12.15｜07:49 - 15:48');
    expect(ride).toHaveTextContent('86.40km');
    expect(ride).toHaveTextContent(zhTW.history.detail);
    expect(run).toHaveAttribute('href', '/history/run');
    expect(run).toHaveTextContent('258 kcal｜6\'40" /km');
    expect(run).toHaveTextContent('2026.12.11｜07:00 - 07:32');
    expect(run).toHaveTextContent('4.80km');
    expect(walk).toHaveTextContent('90 kcal｜—');
    expect(walk).toHaveTextContent('2026.12.04｜07:30 - 08:00');
    expect(within(walk).getByTestId('distance')).toHaveTextContent(/^—$/);
  });

  it('AC-HIST-01 有 25 筆時先顯示 20 筆，捲到底載入其餘 5 筆', async () => {
    const getActivities = mockPages(manyActivities(25));
    renderPage();

    expect(await findRecords()).toHaveLength(20);
    scrollToBottom();

    await vi.waitFor(async () => expect(await findRecords()).toHaveLength(25), WAIT);
    scrollToBottom();
    expect(getActivities).toHaveBeenCalledTimes(2);
  });

  it('AC-HIST-06 列表顯示標題與心情，不顯示標籤', async () => {
    mockFiltered([
      { ...activity({ id: 'run', title: '黃昏的跑步', mood: 'happy' }), tagIds: ['t1'] },
      activity({ id: 'none', title: '沒有心情的紀錄' }),
    ]);
    renderPage();

    const [run, none] = await findRecords();

    expect(within(run).getByText('黃昏的跑步')).toHaveClass('truncate');
    expect(run).toHaveTextContent(zhTW.history.mood.happy);
    expect(run).not.toHaveTextContent('晨跑');
    for (const text of Object.values(zhTW.history.mood)) expect(none).not.toHaveTextContent(text);
  });

  it('AC-HIST-04 沒有紀錄時顯示空狀態，按「新增紀錄」前往新增頁', async () => {
    mockFiltered([]);
    renderPage();

    expect(
      await screen.findByRole('heading', { name: zhTW.history.emptyTitle }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: zhTW.history.listLabel })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: zhTW.history.add }));

    expect(screen.getByText('新增紀錄頁')).toBeInTheDocument();
  });

  it('篩選後沒有結果時顯示查無紀錄，按「清除條件」清掉類型與標籤、保留顯示已隱藏', async () => {
    const getActivities = mockFiltered([activity({ id: 'run' })]);
    renderPage('/history?type=ride&tag=t1&hidden=1');
    expect(
      await screen.findByRole('heading', { name: zhTW.history.noResultTitle }),
    ).toBeInTheDocument();
    expect(screen.getByText(zhTW.history.noResultDescription)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: zhTW.history.add })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: zhTW.history.clearFilters }));

    expect(await findRecords()).toHaveLength(1);
    expect(getActivities).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: null, tagIds: [], includeHidden: true }),
    );
  });

  it('NFR-COM-08 首批載入中：頁首與搜尋列照常顯示，只有紀錄區超過 300 ms 才出現同尺寸的骨架', async () => {
    vi.spyOn(activityApi, 'getActivities').mockReturnValue(new Promise(() => {}));
    renderPage();

    // 不需要資料的部分一開始就在
    expect(screen.getByRole('searchbox', { name: zhTW.history.search })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: zhTW.history.create })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: zhTW.history.toGrid })).toBeInTheDocument();
    // 還沒到 300 ms 不顯示骨架
    expect(screen.queryByText(zhTW.state.loading)).not.toBeInTheDocument();

    expect(await screen.findByText(zhTW.state.loading, undefined, WAIT)).toBeInTheDocument();
    const cards = document.querySelectorAll('.h-28\\.25');
    expect(cards).toHaveLength(3);
    expect(screen.getByRole('searchbox', { name: zhTW.history.search })).toBeInTheDocument();
  });

  it('NFR-COM-08 圖鑑檢視的骨架為兩欄、卡片高度與圖鑑卡相同', async () => {
    vi.spyOn(activityApi, 'getActivities').mockReturnValue(new Promise(() => {}));
    renderPage('/history?view=grid');

    await screen.findByText(zhTW.state.loading, undefined, WAIT);
    expect(document.querySelectorAll('.h-49\\.75')).toHaveLength(4);
    expect(document.querySelector('.grid-cols-2')).toBeInTheDocument();
  });

  it('NFR-COM-08 首批載入失敗時用一般用語說明，按「重試」重新查詢', async () => {
    const getActivities = vi
      .spyOn(activityApi, 'getActivities')
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValue({ items: [activity()], nextCursor: null });
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent(zhTW.state.errorTitle);
    expect(screen.queryByText('boom')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: zhTW.state.retry }));

    expect(await findRecords()).toHaveLength(1);
    expect(getActivities).toHaveBeenCalledTimes(2);
  });

  it('NFR-COM-08 下一批失敗時保留前 20 筆，按「重試」再次請求', async () => {
    const getActivities = mockPages(manyActivities(25));
    renderPage();
    await findRecords();
    getActivities.mockRejectedValueOnce(new Error('boom'));

    scrollToBottom();

    expect(await screen.findByRole('alert', undefined, WAIT)).toHaveTextContent(
      zhTW.history.loadMoreError,
    );
    expect(await findRecords()).toHaveLength(20);
    // 失敗後捲到底不會自動重打
    scrollToBottom();
    expect(getActivities).toHaveBeenCalledTimes(2);

    await userEvent.click(screen.getByRole('button', { name: zhTW.state.retry }));

    await vi.waitFor(async () => expect(await findRecords()).toHaveLength(25));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(getActivities).toHaveBeenCalledTimes(3);
  });

  it('FR-HIST-02 還有下一批時底部顯示滑到底提示，停留後才要求下一批', async () => {
    const getActivities = mockPages(manyActivities(25));
    renderPage();
    await findRecords();
    expect(screen.getByText(zhTW.history.reachedBottom)).toBeInTheDocument();

    scrollToBottom();

    expect(getActivities).toHaveBeenCalledTimes(1);
    await vi.waitFor(async () => expect(await findRecords()).toHaveLength(25), WAIT);
    expect(screen.queryByText(zhTW.history.reachedBottom)).not.toBeInTheDocument();
  });

  it('全部載入後提示平常看不到，滑到底後回彈時才顯示，沒有轉圈', async () => {
    const getActivities = mockPages(manyActivities(5));
    renderPage();
    await findRecords();

    const message = screen.getByText(zhTW.history.endReached);
    expect(screen.queryByText(zhTW.history.reachedBottom)).not.toBeInTheDocument();
    expect(message.parentElement).toHaveClass('opacity-0');
    expect(screen.getByTestId('load-more-area')).not.toHaveClass('animate-rebound');

    fireEvent.wheel(window, { deltaY: 120 });

    expect(screen.getByTestId('load-more-area')).toHaveClass('animate-rebound');
    expect(message.parentElement).toHaveClass('opacity-100');
    expect(screen.queryByTestId('loading-spinner')).not.toBeInTheDocument();
    expect(getActivities).toHaveBeenCalledTimes(1);

    // 回彈結束後提示淡出，列表停在最後一筆
    await vi.waitFor(() => expect(message.parentElement).toHaveClass('opacity-0'), WAIT);
  });

  it('在底部往下拉超過一段距離才回彈，不顯示箭頭', async () => {
    mockPages(manyActivities(5));
    renderPage();
    await findRecords();

    fireEvent.wheel(window, { deltaY: 10 });
    expect(screen.getByTestId('load-more-area')).not.toHaveClass('animate-rebound');

    fireEvent.wheel(window, { deltaY: 40 });
    expect(screen.getByTestId('load-more-area')).toHaveClass('animate-rebound');
    expect(screen.queryByTestId('scroll-arrow')).not.toBeInTheDocument();
  });

  it('一次拉動只回彈一次，回彈途中繼續拉不會重彈', async () => {
    mockPages(manyActivities(5));
    renderPage();
    await findRecords();

    const area = screen.getByTestId('load-more-area');
    fireEvent.wheel(window, { deltaY: 120 });
    expect(area).toHaveClass('animate-rebound');
    fireEvent.wheel(window, { deltaY: 120 });
    fireEvent.wheel(window, { deltaY: 120 });
    expect(area).toHaveClass('animate-rebound');
    expect(screen.getByText(zhTW.history.endReached).parentElement).toHaveClass('opacity-100');
  });

  it('手機版頁首漸層有山，雲隨機出現', async () => {
    mockPages(manyActivities(5));
    renderPage();
    await findRecords();

    const scenery = screen.getByTestId('mountain');
    expect(scenery).toBeInTheDocument();
    expect(scenery).toHaveAttribute('alt', '');
    expect((await screen.findAllByTestId('cloud', {}, WAIT)).length).toBeGreaterThan(0);
  });

  it('資料區最上方有「顯示已隱藏」開關，預設關閉，開啟後顯示隱藏紀錄並寫進網址', async () => {
    const getActivities = mockPages([
      activity({ id: 'shown', title: '一般紀錄' }),
      activity({ id: 'secret', title: '隱藏紀錄', isHidden: true }),
    ]);
    renderPage();
    await findRecords();

    const toggle = screen.getByRole('switch', { name: zhTW.history.showHidden });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    // 開關在紀錄區裡，會跟著紀錄一起捲動
    expect(screen.getByTestId('history-scroll')).toContainElement(toggle);
    expect(getActivities).toHaveBeenLastCalledWith(
      expect.objectContaining({ includeHidden: false }),
    );

    await userEvent.click(toggle);

    await vi.waitFor(
      () =>
        expect(getActivities).toHaveBeenLastCalledWith(
          expect.objectContaining({ includeHidden: true }),
        ),
      WAIT,
    );
    expect(screen.getByRole('switch', { name: zhTW.history.showHidden })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('網址帶 hidden=1 時開關為開啟；沒有紀錄時開關仍在', async () => {
    mockPages([]);
    renderPage('/history?hidden=1');

    expect(await screen.findByRole('switch', { name: zhTW.history.showHidden })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('「顯示已隱藏」開關捲出畫面就出現「回最頂」按鈕，按下回到紀錄區最上方；開關在畫面內時不顯示', async () => {
    mockPages(manyActivities(5));
    renderPage();
    await findRecords();
    const scroller = screen.getByTestId('history-scroll');
    const toggleRow = screen.getByTestId('hidden-toggle-row');

    setIntersecting(toggleRow, true);
    expect(screen.queryByRole('button', { name: zhTW.history.backToTop })).not.toBeInTheDocument();

    setIntersecting(toggleRow, false);
    const button = await screen.findByRole('button', { name: zhTW.history.backToTop });
    // 白底、圖示上下翻轉
    expect(button).toHaveClass('bg-surface');
    expect(button.querySelector('svg')).toHaveClass('rotate-180');

    scroller.scrollTop = 600;
    await userEvent.click(button);
    expect(scroller.scrollTop).toBe(0);

    setIntersecting(toggleRow, true);
    expect(screen.queryByRole('button', { name: zhTW.history.backToTop })).not.toBeInTheDocument();
  });

  it('下一批載入失敗時不顯示到底提示', async () => {
    const getActivities = mockPages(manyActivities(25));
    renderPage();
    await findRecords();
    getActivities.mockRejectedValueOnce(new Error('boom'));

    scrollToBottom();

    await screen.findByRole('alert', undefined, WAIT);
    expect(screen.queryByText(zhTW.history.endReached)).not.toBeInTheDocument();
  });

  it('NFR-COM-08 下一批載入中保留已載入項目與提示', async () => {
    const getActivities = mockPages(manyActivities(25));
    renderPage();
    await findRecords();
    getActivities.mockImplementationOnce(() => new Promise(() => {}));

    scrollToBottom();

    await vi.waitFor(() => expect(getActivities).toHaveBeenCalledTimes(2), WAIT);
    expect(screen.getByText(zhTW.history.reachedBottom)).toBeInTheDocument();
    expect(await findRecords()).toHaveLength(20);
  });

  it('往下滑時顯示向下箭頭，停下後換成轉圈', async () => {
    mockPages(manyActivities(25));
    renderPage();
    await findRecords();
    expect(screen.queryByTestId('scroll-arrow')).not.toBeInTheDocument();
    expect(screen.queryByTestId('loading-spinner')).not.toBeInTheDocument();

    fireEvent.wheel(window, { deltaY: 120 });
    scrollToBottom();

    expect(screen.getByTestId('scroll-arrow')).toBeInTheDocument();
    expect(screen.queryByTestId('loading-spinner')).not.toBeInTheDocument();
    expect(await screen.findByTestId('loading-spinner', undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByTestId('scroll-arrow')).not.toBeInTheDocument();
  });

  it('往上滑時不顯示箭頭', async () => {
    mockPages(manyActivities(25));
    renderPage();
    await findRecords();

    fireEvent.wheel(window, { deltaY: -120 });

    expect(screen.queryByTestId('scroll-arrow')).not.toBeInTheDocument();
  });

  it('手指還在拖曳時不載入下一批，放開後才載入', async () => {
    const getActivities = mockPages(manyActivities(25));
    renderPage();
    await findRecords();

    fireEvent.touchStart(window, { touches: [{ clientY: 500 }] });
    fireEvent.touchMove(window, { touches: [{ clientY: 400 }] });
    scrollToBottom();
    await act(() => new Promise((resolve) => setTimeout(resolve, 1500)));

    expect(screen.getByTestId('scroll-arrow')).toBeInTheDocument();
    expect(getActivities).toHaveBeenCalledTimes(1);
    fireEvent.touchEnd(window, { touches: [] });

    await vi.waitFor(() => expect(getActivities).toHaveBeenCalledTimes(2), WAIT);
  });

  it('回首頁再進入時從第一批重新載入', async () => {
    const getActivities = mockPages(manyActivities(25));
    renderPage();
    await findRecords();
    scrollToBottom();
    await vi.waitFor(async () => expect(await findRecords()).toHaveLength(25), WAIT);

    await userEvent.click(screen.getByRole('button', { name: zhTW.nav.back }));
    await userEvent.click(screen.getByRole('link', { name: '回到紀錄' }));

    expect(await findRecords()).toHaveLength(20);
    expect(getActivities).toHaveBeenLastCalledWith(expect.objectContaining({ cursor: null }));
    expect(getActivities).toHaveBeenCalledTimes(3);
  });

  it('只有紀錄區可以捲動，頁首不在捲動區內', async () => {
    mockFiltered([activity()]);
    renderPage();
    await findRecords();
    const scroller = screen.getByTestId('history-scroll');

    // relative：讓卡片裡視覺隱藏的文字留在捲動區內，整頁才不會被撐高而能捲動
    expect(scroller).toHaveClass('relative', 'overflow-y-auto');
    expect(scroller).toContainElement(screen.getByRole('list', { name: zhTW.history.listLabel }));
    expect(scroller).not.toContainElement(
      screen.getByRole('heading', { name: zhTW.history.title }),
    );
  });

  it('到底後即使滾輪還在轉，箭頭很快換成轉圈', async () => {
    mockPages(manyActivities(25));
    renderPage();
    await findRecords();
    const inertia = setInterval(() => fireEvent.wheel(window, { deltaY: 60 }), 40);

    fireEvent.wheel(window, { deltaY: 60 });
    scrollToBottom();
    await act(() => new Promise((resolve) => setTimeout(resolve, 600)));
    clearInterval(inertia);

    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
    expect(screen.queryByTestId('scroll-arrow')).not.toBeInTheDocument();
  });

  it('預設依開始時間新到舊，排序按鈕顯示「新到舊」', async () => {
    const getActivities = mockFiltered([activity()]);
    renderPage();
    await findRecords();

    expect(sortButton()).toHaveTextContent(zhTW.history.sort.default);
    expect(getActivities).toHaveBeenLastCalledWith(
      expect.objectContaining({ sort: 'default', cursor: null }),
    );
  });

  it('排序選單列出其他五個選項，選「熱量高」後收起並從第一批重新查詢', async () => {
    const getActivities = mockFiltered([activity()]);
    renderPage();
    await findRecords();

    await userEvent.click(sortButton());
    const menu = screen.getByRole('list', { name: zhTW.history.sortMenu });
    expect(
      within(menu)
        .getAllByRole('button')
        .map((item) => item.textContent),
    ).toEqual(['舊到新', '熱量高', '熱量低', '速度快', '速度慢']);
    await userEvent.click(within(menu).getByRole('button', { name: '熱量高' }));

    expect(screen.queryByRole('list', { name: zhTW.history.sortMenu })).not.toBeInTheDocument();
    expect(sortButton()).toHaveTextContent('熱量高');
    await vi.waitFor(() =>
      expect(getActivities).toHaveBeenLastCalledWith(
        expect.objectContaining({ sort: 'kcalDesc', cursor: null }),
      ),
    );
  });

  it('排序選單按 Escape 或點外面時收起', async () => {
    mockFiltered([activity()]);
    renderPage();
    await findRecords();

    await userEvent.click(sortButton());
    await userEvent.keyboard('{Escape}');
    expect(isSortMenuOpen()).toBe(false);
    await userEvent.click(sortButton());
    await userEvent.click(screen.getByRole('heading', { name: zhTW.history.title }));

    expect(isSortMenuOpen()).toBe(false);
  });

  it('切換檢視時保留排序', async () => {
    const getActivities = mockFiltered([activity()]);
    renderPage('/history?sort=speedAsc');
    await findRecords();

    await userEvent.click(screen.getByRole('button', { name: zhTW.history.toGrid }));
    await findCards();

    expect(sortButton()).toHaveTextContent('速度慢');
    expect(getActivities).toHaveBeenLastCalledWith(expect.objectContaining({ sort: 'speedAsc' }));
  });

  it('按「選取」出現刪除按鈕與遮罩，沒有選中時刪除停用；再按一次離開', async () => {
    mockFiltered([activity()]);
    renderPage();
    await findRecords();
    expect(screen.queryByRole('button', { name: zhTW.history.delete })).not.toBeInTheDocument();
    expect(screen.queryByTestId('select-mask')).not.toBeInTheDocument();

    await userEvent.click(selectButton());

    expect(selectButton()).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: zhTW.history.delete })).toBeDisabled();
    expect(screen.getByTestId('select-mask')).toBeInTheDocument();
    await userEvent.click(selectButton());

    expect(screen.queryByTestId('select-mask')).not.toBeInTheDocument();
    expect(await findRecords()).toHaveLength(1);
  });

  it.each(['list', 'grid'])('選取模式（%s）點紀錄是選中與取消，不開啟詳情', async (view) => {
    mockFiltered([activity({ title: '晨間跑步' })]);
    renderPage(view === 'grid' ? '/history?view=grid' : '/history');
    await screen.findByText('晨間跑步');
    await userEvent.click(selectButton());
    const record = recordToggle('晨間跑步');
    const content = record.previousElementSibling;
    expect(record).toHaveAttribute('aria-pressed', 'false');
    expect(content).toHaveClass('opacity-50');

    await userEvent.click(record);

    expect(record).toHaveAttribute('aria-pressed', 'true');
    expect(content).not.toHaveClass('opacity-50');
    expect(screen.queryByText('詳情頁')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: zhTW.history.delete })).toBeEnabled();
    await userEvent.click(record);

    expect(record).toHaveAttribute('aria-pressed', 'false');
    expect(content).toHaveClass('opacity-50');
  });

  it('按 Escape 離開選取模式並清除選取', async () => {
    mockFiltered([activity({ title: '晨間跑步' })]);
    renderPage();
    await findRecords();
    await userEvent.click(selectButton());
    await userEvent.click(recordToggle('晨間跑步'));

    await userEvent.keyboard('{Escape}');

    expect(screen.queryByTestId('select-mask')).not.toBeInTheDocument();
    await userEvent.click(selectButton());
    expect(recordToggle('晨間跑步')).toHaveAttribute('aria-pressed', 'false');
  });

  it('確認後才刪除選中的紀錄，重新查詢並離開選取模式', async () => {
    const items = [activity({ id: 'a', title: '甲' }), activity({ id: 'b', title: '乙' })];
    vi.spyOn(activityApi, 'getActivities').mockImplementation(async () => ({
      items: [...items],
      nextCursor: null,
    }));
    const remove = vi.spyOn(activityApi, 'deleteActivities').mockImplementation(async (ids) => {
      items.splice(0, items.length, ...items.filter((item) => !ids.includes(item.id)));
    });
    renderPage();
    await findRecords();
    await userEvent.click(selectButton());
    await userEvent.click(recordToggle('甲'));
    await userEvent.click(recordToggle('乙'));
    await userEvent.click(recordToggle('乙'));

    await userEvent.click(screen.getByRole('button', { name: zhTW.history.delete }));
    const dialog = screen.getByRole('dialog', { name: zhTW.history.deleteTitle(1) });
    expect(dialog).toHaveTextContent(zhTW.history.deleteDescription);
    expect(remove).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: zhTW.history.delete }));

    expect(remove).toHaveBeenCalledWith(['a']);
    await vi.waitFor(async () => expect(await findRecords()).toHaveLength(1));
    expect(screen.queryByText('甲')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByTestId('select-mask')).not.toBeInTheDocument();
  });

  it('刪除完成後焦點回到紀錄捲動區，鍵盤仍能捲動', async () => {
    mockFiltered([activity({ title: '甲' })]);
    vi.spyOn(activityApi, 'deleteActivities').mockResolvedValue();
    renderPage();
    await findRecords();
    await userEvent.click(selectButton());
    await userEvent.click(recordToggle('甲'));
    await userEvent.click(screen.getByRole('button', { name: zhTW.history.delete }));

    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: zhTW.history.delete }),
    );

    await vi.waitFor(() => expect(screen.getByTestId('history-scroll')).toHaveFocus());
  });

  it('確認畫面按「取消」不刪除，保留選取', async () => {
    mockFiltered([activity({ title: '甲' })]);
    const remove = vi.spyOn(activityApi, 'deleteActivities');
    renderPage();
    await findRecords();
    await userEvent.click(selectButton());
    await userEvent.click(recordToggle('甲'));
    await userEvent.click(screen.getByRole('button', { name: zhTW.history.delete }));

    await userEvent.click(screen.getByRole('button', { name: zhTW.history.cancel }));

    expect(remove).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(recordToggle('甲')).toHaveAttribute('aria-pressed', 'true');
  });

  it('NFR-COM-08 刪除失敗時用一般用語說明並保留選取', async () => {
    mockFiltered([activity({ title: '甲' })]);
    vi.spyOn(activityApi, 'deleteActivities').mockRejectedValue(new Error('boom'));
    renderPage();
    await findRecords();
    await userEvent.click(selectButton());
    await userEvent.click(recordToggle('甲'));
    await userEvent.click(screen.getByRole('button', { name: zhTW.history.delete }));
    const dialog = screen.getByRole('dialog');

    await userEvent.click(within(dialog).getByRole('button', { name: zhTW.history.delete }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(zhTW.history.deleteError);
    expect(screen.queryByText('boom')).not.toBeInTheDocument();
    expect(recordToggle('甲')).toHaveAttribute('aria-pressed', 'true');
  });

  it('在底部往上拉時列表以較短距離跟著移動，放開後歸位', async () => {
    mockFiltered([activity()]);
    renderPage();
    await findRecords();
    const area = screen.getByTestId('load-more-area');

    fireEvent.touchStart(window, { touches: [{ clientY: 500 }] });
    fireEvent.touchMove(window, { touches: [{ clientY: 400 }] });
    expect(area.style.translate).toBe('0px -40px');
    fireEvent.touchEnd(window, { touches: [] });

    expect(area.style.translate).toBe('');
  });

  it('使用者要求減少動態效果時上拉不移動', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    mockFiltered([activity()]);
    renderPage();
    await findRecords();

    fireEvent.touchStart(window, { touches: [{ clientY: 500 }] });
    fireEvent.touchMove(window, { touches: [{ clientY: 400 }] });

    expect(screen.getByTestId('load-more-area').style.translate || '').toBe('');
    vi.unstubAllGlobals();
  });

  it('頁面上沒有類型、標籤與「顯示已隱藏」控制項', async () => {
    mockFiltered([activity()]);
    renderPage();
    await findRecords();

    expect(screen.queryByRole('button', { name: zhTW.activityType.run })).not.toBeInTheDocument();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  it('網址帶 type、tag、hidden 時依條件顯示，隱藏紀錄標示「已隱藏」', async () => {
    const getActivities = mockFiltered([
      { ...activity({ id: 'secret', isHidden: true }), tagIds: ['t1'] },
    ]);
    renderPage('/history?type=run&tag=t1&hidden=1');

    const [secret] = await findRecords();

    expect(secret).toHaveTextContent(zhTW.history.hidden);
    expect(secret).toHaveClass('opacity-50');
    expect(getActivities).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'run', tagIds: ['t1'], includeHidden: true }),
    );
  });

  it('依開始時間排序時依日期分組，標題為今天、昨天或日期', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-10T04:00:00Z') });
    mockFiltered([
      activity({
        id: 'a',
        startedAt: Date.parse('2026-12-10T01:00:00Z'),
        endedAt: Date.parse('2026-12-10T02:00:00Z'),
      }),
      activity({
        id: 'b',
        startedAt: Date.parse('2026-12-09T01:00:00Z'),
        endedAt: Date.parse('2026-12-09T02:00:00Z'),
      }),
      activity({
        id: 'c',
        startedAt: Date.parse('2026-12-09T03:00:00Z'),
        endedAt: Date.parse('2026-12-09T04:00:00Z'),
      }),
      activity({
        id: 'd',
        startedAt: Date.parse('2026-12-05T01:00:00Z'),
        endedAt: Date.parse('2026-12-05T02:00:00Z'),
      }),
    ]);
    renderPage();
    await findRecords();

    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      zhTW.history.today,
      zhTW.history.yesterday,
      '2026.12.05',
    ]);
    vi.useRealTimers();
  });

  it('圖鑑檢視連續由左到右排列，標題在該日第一張卡上方，換日的卡有垂直分隔線', async () => {
    mockFiltered([
      activityOn('a1', '2026-11-05'),
      activityOn('a2', '2026-11-05'),
      activityOn('b1', '2026-11-04'),
    ]);
    renderPage('/history?view=grid');
    await findCards();

    const cells = within(screen.getByRole('list', { name: zhTW.history.gridLabel })).getAllByRole(
      'listitem',
    );
    expect(cells).toHaveLength(3);
    expect(within(cells[0]).getByRole('heading', { level: 2 })).toHaveTextContent('2026.11.05');
    expect(within(cells[1]).queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
    expect(within(cells[2]).getByRole('heading', { level: 2 })).toHaveTextContent('2026.11.04');
    expect(cells[0]).not.toHaveClass('before:absolute');
    expect(cells[1]).not.toHaveClass('before:absolute');
    // 第 3 格在四欄中不是列首，兩欄時是列首
    expect(cells[2]).toHaveClass('lg:before:block');
    expect(cells[2]).not.toHaveClass('max-lg:before:block');
  });

  it('捲動區有捲軸時，頁首外層留同寬的右側空白，兩者的內容區才對齊', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(400);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(385);
    mockFiltered([activity()]);
    renderPage();
    await findRecords();

    expect(screen.getByTestId('history-header-frame')).toHaveStyle({ paddingRight: '15px' });
  });

  it('清單與圖鑑的搜尋列相同，日期標題的高度相同', async () => {
    mockFiltered([activity()]);
    renderPage();
    await findRecords();
    const listSearch = screen.getByRole('searchbox').parentElement?.className;
    const listHeading = screen.getByRole('heading', { level: 2 }).className;
    cleanup();

    renderPage('/history?view=grid');
    await findCards();

    expect(screen.getByRole('searchbox').parentElement?.className).toBe(listSearch);
    expect(screen.getByRole('heading', { level: 2 }).className).toContain('h-5');
    expect(listHeading).toContain('h-5');
    // 手機也顯示
    expect(listHeading).not.toMatch(/(^| )hidden( |$)/);
  });

  it('清單卡片的類型與日期在左下角同一區塊，與熱量那行分開', async () => {
    mockFiltered([activity()]);
    renderPage();
    const [card] = await findRecords();

    const bottom = within(card).getByText(zhTW.activityType.run).closest('div');
    expect(bottom).toHaveTextContent('2026.12.11');
    expect(bottom).not.toHaveTextContent('kcal');
    expect(bottom).toHaveClass('self-end');
  });

  it('選取模式下「詳細」換成圓圈：未選空心、選中打勾', async () => {
    mockFiltered([activity({ title: '甲' })]);
    renderPage();
    const [card] = await findRecords();
    expect(card).toHaveTextContent(zhTW.history.detail);

    await userEvent.click(selectButton());

    const list = screen.getByRole('list', { name: zhTW.history.listLabel });
    expect(list).not.toHaveTextContent(zhTW.history.detail);
    const mark = within(list).getByTestId('select-mark');
    expect(mark).toHaveAttribute('data-selected', 'false');

    await userEvent.click(recordToggle('甲'));

    expect(within(list).getByTestId('select-mark')).toHaveAttribute('data-selected', 'true');
  });

  it('選取模式下「建立」改為「清除」，清除所有選取但不離開選取模式', async () => {
    mockFiltered([activity({ id: 'a', title: '甲' }), activity({ id: 'b', title: '乙' })]);
    renderPage();
    await findRecords();

    await userEvent.click(selectButton());

    expect(screen.queryByRole('button', { name: zhTW.history.create })).not.toBeInTheDocument();
    const clear = screen.getByRole('button', { name: zhTW.history.clear });
    expect(clear).toBeDisabled();

    await userEvent.click(recordToggle('甲'));
    await userEvent.click(recordToggle('乙'));
    expect(clear).toBeEnabled();
    await userEvent.click(clear);

    expect(recordToggle('甲')).toHaveAttribute('aria-pressed', 'false');
    expect(recordToggle('乙')).toHaveAttribute('aria-pressed', 'false');
    expect(selectButton()).toHaveAttribute('aria-pressed', 'true');
    expect(clear).toBeDisabled();

    await userEvent.click(selectButton());

    expect(screen.getByRole('button', { name: zhTW.history.create })).toBeEnabled();
  });

  it('選取圓圈上方留 8 px', async () => {
    mockFiltered([activity()]);
    renderPage();
    await findRecords();

    await userEvent.click(selectButton());

    expect(screen.getByTestId('select-mark').parentElement).toHaveClass('pt-2');
  });

  it('圖鑑卡的「詳細」上方留 8 px', async () => {
    mockFiltered([activity({ mood: 'happy' })]);
    renderPage('/history?view=grid');
    const [card] = await findCards();

    expect(within(card).getByText(zhTW.history.detail)).toHaveClass('pt-2');
  });

  it('圖鑑卡沒有心情時也保留心情的位置，公里數位置才會一致', async () => {
    mockFiltered([
      activity({ id: 'a', title: '甲', mood: 'happy' }),
      activity({ id: 'b', title: '乙', mood: null }),
    ]);
    renderPage('/history?view=grid');
    const [withMood, withoutMood] = await findCards();

    expect(within(withMood).queryByTestId('mood-slot')).not.toBeInTheDocument();
    const slot = within(withoutMood).getByTestId('mood-slot');
    expect(slot).toHaveClass('size-6');
    expect(slot).toHaveAttribute('aria-hidden', 'true');
  });

  it('放大鏡按下後搜尋欄取得焦點', async () => {
    mockFiltered([activity()]);
    renderPage();
    await findRecords();

    await userEvent.click(screen.getByRole('button', { name: zhTW.history.search }));

    expect(screen.getByRole('searchbox')).toHaveFocus();
  });

  it('依熱量排序時不分組', async () => {
    mockFiltered([activity()]);
    renderPage('/history?sort=kcalDesc');
    await findRecords();

    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
  });

  it('網址的 type 無法辨識時視為全部', async () => {
    const getActivities = mockFiltered([activity()]);
    renderPage('/history?type=swim');
    await findRecords();

    expect(getActivities).toHaveBeenLastCalledWith(expect.objectContaining({ type: null }));
  });

  it('NFR-COM-05 頁首顯示標題與按鈕，按「建立」前往新增紀錄', async () => {
    mockFiltered([activity()]);
    renderPage();

    expect(screen.getByRole('heading', { level: 1, name: zhTW.history.title })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: zhTW.history.create }));

    expect(screen.getByText('新增紀錄頁')).toBeInTheDocument();
  });

  it('NFR-COM-05 尚未實作的篩選是停用的', async () => {
    mockFiltered([activity()]);
    renderPage();
    await findRecords();

    for (const name of [zhTW.history.filter]) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }
  });

  it('頁首的返回鈕回首頁', async () => {
    mockFiltered([activity()]);
    renderPage();

    await userEvent.click(screen.getByRole('button', { name: zhTW.nav.back }));

    expect(screen.getByText('首頁內容')).toBeInTheDocument();
  });

  it('AC-HIST-07 清單已篩選「跑步」，切換成圖鑑仍只顯示跑步，再按一次回到清單', async () => {
    mockFiltered([activity({ id: 'run' }), activity({ id: 'walk', type: 'walk' })]);
    renderPage('/history?type=run');
    expect(await findRecords()).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: zhTW.history.toGrid }));

    expect(await findCards()).toHaveLength(1);
    expect(screen.queryByRole('list', { name: zhTW.history.listLabel })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: zhTW.history.toList }));
    expect(await findRecords()).toHaveLength(1);
  });

  it('AC-HIST-08 圖鑑卡顯示內容、不顯示標籤，點選開啟詳情', async () => {
    vi.spyOn(activityApi, 'getTags').mockResolvedValue([{ id: 't1', name: '晨跑' }]);
    mockFiltered([{ ...activity({ id: 'run', distanceM: 5000, mood: 'happy' }), tagIds: ['t1'] }]);
    renderPage('/history?view=grid');

    const [card] = await findCards();

    expect(within(card).getByText('黃昏的跑步')).toHaveClass('line-clamp-2');
    expect(card).toHaveTextContent('258 kcal｜6\'40" /km');
    expect(card).toHaveTextContent(zhTW.activityType.run);
    expect(card).toHaveTextContent('2026.12.11');
    expect(card).toHaveTextContent('07:00 - 07:32');
    expect(card).toHaveTextContent('5.00km');
    expect(card).toHaveTextContent(zhTW.history.mood.happy);
    expect(card).not.toHaveTextContent('晨跑');
    await userEvent.click(card);
    expect(screen.getByText('詳情頁')).toBeInTheDocument();
  });

  it('圖鑑檢視下清除篩選條件後仍是圖鑑', async () => {
    mockFiltered([activity()]);
    renderPage('/history?view=grid&type=ride');

    await userEvent.click(await screen.findByRole('button', { name: zhTW.history.clearFilters }));

    expect(await findCards()).toHaveLength(1);
  });

  it('NFR-COM-05 搜尋欄可以輸入文字，目前不影響紀錄', async () => {
    const getActivities = mockFiltered([activity()]);
    renderPage();
    await findRecords();
    const search = screen.getByRole('searchbox', { name: zhTW.history.search });

    await userEvent.type(search, '晨跑');

    expect(search).toHaveValue('晨跑');
    expect(await findRecords()).toHaveLength(1);
    expect(getActivities).toHaveBeenCalledTimes(1);
  });

  it('AC-HIST-07 切換鈕在清單顯示格狀圖示，在圖鑑顯示三線圖示', async () => {
    mockFiltered([activity()]);
    renderPage();
    await findRecords();
    const toGrid = screen.getByRole('button', { name: zhTW.history.toGrid });
    // 格狀圖示由四個方框組成，三線圖示沒有方框
    expect(toGrid.querySelectorAll('rect')).toHaveLength(4);

    await userEvent.click(toGrid);

    const toList = screen.getByRole('button', { name: zhTW.history.toList });
    expect(toList.querySelectorAll('rect')).toHaveLength(0);
    expect(toList.querySelector('path')).not.toBeNull();
  });
});
