import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { formatDate } from '@/lib/formatActivity';
import { zhTW } from '@/locales/zh-TW';

import unknownIcon from '@/assets/badges/badge-unknown.svg';

import { badgeApi } from '../api';
import { sampleBadgeApi } from '../api.sample';
import { grantBadges, resetNewBadges } from '../newBadgeStore';
import type { Badge } from '../types';
import { BadgeListPage } from './BadgeListPage';

const copy = zhTW.badge;

// spy 會換掉 badgeApi 的方法，所以直接用範例版本身
const sampleGetBadges = sampleBadgeApi.getBadges.bind(sampleBadgeApi);

function badge(overrides: Partial<Badge> = {}): Badge {
  return {
    id: 'b1',
    name: '第一次紀錄',
    description: '第一次完成一筆紀錄',
    iconUrl: '/icon.svg',
    category: 'count',
    group: 'record',
    earnedAt: null,
    progress: 0,
    target: 1,
    unit: 'times',
    activityType: null,
    ...overrides,
  };
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <BadgeListPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function mockBadges(items: Badge[]) {
  return vi.spyOn(badgeApi, 'getBadges').mockResolvedValue({ items });
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  resetNewBadges();
  vi.useRealTimers();
  cleanup();
});

describe('徽章列表', () => {
  it('FR-BADGE-01 未取得的徽章用同一張圖加黑白遮罩，每張都有名稱', async () => {
    mockBadges([
      badge({
        id: 'a',
        name: '第一次跑步',
        iconUrl: '/run.svg',
        earnedAt: Date.parse('2026-12-05T02:00:00Z'),
      }),
      badge({ id: 'b', name: '第一次健走', iconUrl: '/walk.svg' }),
    ]);
    renderPage();

    const earned = await screen.findByRole('button', { name: copy.cardLabel('第一次跑步', true) });
    const locked = screen.getByRole('button', { name: copy.cardLabel('第一次健走', false) });
    expect(earned.querySelector('img')?.getAttribute('src')).toBe('/run.svg');
    expect(earned.querySelector('img')).not.toHaveClass('grayscale');
    // 已取得的有閃光，未取得的沒有
    expect(earned.querySelector('.badge-shine')).not.toBeNull();
    expect(locked.querySelector('img')?.getAttribute('src')).toBe('/walk.svg');
    expect(locked.querySelector('img')).toHaveClass('grayscale');
    expect(locked.querySelector('.badge-shine')).toBeNull();
    expect(locked).toHaveTextContent('第一次健走');
  });

  it('AC-BADGE-12 預設圖鑑；切到清單後，已取得的顯示獲得日期，另外 2 枚顯示「未獲得」', async () => {
    const earnedAt = Date.parse('2026-12-05T02:00:00Z');
    mockBadges([
      badge({ id: 'a', name: '第一次跑步', earnedAt }),
      badge({ id: 'b', name: '第一次健走' }),
      badge({ id: 'c', name: '第一次騎車' }),
    ]);
    renderPage();
    await screen.findByRole('button', { name: copy.cardLabel('第一次跑步', true) });
    // 開啟時是圖鑑：切換鈕是「切到清單」，卡片上還沒有獲得日期
    expect(screen.queryByRole('button', { name: copy.toGrid })).not.toBeInTheDocument();
    expect(screen.queryByText(copy.earnedAt(formatDate(earnedAt)))).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: copy.toList }));

    const earned = screen.getByRole('button', { name: copy.cardLabel('第一次跑步', true) });
    expect(earned).toHaveTextContent(copy.earnedAt(formatDate(earnedAt)));
    for (const name of ['第一次健走', '第一次騎車']) {
      const locked = screen.getByRole('button', { name: copy.cardLabel(name, false) });
      expect(locked).toHaveTextContent(copy.notEarnedYet);
      expect(locked.querySelector('img')).toHaveClass('grayscale');
    }
  });

  it('FR-BADGE-01 徽章圖示載入失敗時改用 unknown 徽章', async () => {
    mockBadges([badge({ iconUrl: '/missing.svg' })]);
    renderPage();

    const image = (await screen.findByRole('button', { name: /^第一次紀錄/ })).querySelector(
      'img',
    )!;
    fireEvent.error(image);

    expect(image.getAttribute('src')).toContain(unknownIcon);
  });

  it('FR-BADGE-01 依分區（運動、紀錄相關、其他）顯示，沒有徽章的分區不出現', async () => {
    mockBadges([badge({ id: 'a' }), badge({ id: 'b', name: '第一次跑步', group: 'sport' })]);
    renderPage();

    expect(await screen.findByRole('region', { name: copy.group.record })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: copy.group.sport })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: copy.group.other })).not.toBeInTheDocument();
  });

  it('FR-BADGE-01 同一分區內已取得的排在未取得前面', async () => {
    const earnedAt = Date.parse('2026-12-05T02:00:00Z');
    mockBadges([
      badge({ id: 'a', name: '第一次健走' }),
      badge({ id: 'b', name: '第一次騎車' }),
      badge({ id: 'c', name: '第一次跑步', earnedAt }),
    ]);
    renderPage();

    const section = await screen.findByRole('region', { name: copy.group.record });
    expect(
      within(section)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual([
      copy.cardLabel('第一次跑步', true),
      copy.cardLabel('第一次健走', false),
      copy.cardLabel('第一次騎車', false),
    ]);
  });

  it('AC-BADGE-08 後端回傳的徽章依列表分區放進運動、紀錄相關、其他', async () => {
    // 走 HTTP 版，連分區判斷一起測
    vi.mocked(badgeApi.getBadges).mockRestore();
    const row = (id: number, name: string, fields: object) => ({
      id: `00000000-0000-4000-8000-00000000000${id}`,
      name,
      description: name,
      iconUrl: '/icon.svg',
      category: 'count',
      earnedAt: null,
      progress: 0,
      target: 1,
      unit: 'times',
      activityType: null,
      ...fields,
    });
    const items = [
      row(1, '第一次跑步', { activityType: 'run' }),
      row(2, '累計 300 大卡', { target: 300, unit: 'kcal' }),
      row(3, '第一次紀錄', {}),
      row(4, '連續達成一週', { category: 'streak', unit: 'weeks' }),
      row(5, '2026 聖誕節', { category: 'limited' }),
    ];
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ items }))),
    );
    renderPage();

    const names = async (group: keyof typeof copy.group) =>
      within(await screen.findByRole('region', { name: copy.group[group] }))
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label'));
    expect(await names('sport')).toEqual([
      copy.cardLabel('第一次跑步', false),
      copy.cardLabel('累計 300 大卡', false),
    ]);
    expect(await names('record')).toEqual([
      copy.cardLabel('第一次紀錄', false),
      copy.cardLabel('連續達成一週', false),
    ]);
    expect(await names('other')).toEqual([copy.cardLabel('2026 聖誕節', false)]);
  });

  it('AC-BADGE-10 3 枚中取得 1 枚，切到「未取得」只顯示另外 2 枚', async () => {
    mockBadges([
      badge({ id: 'a', name: '第一次跑步', earnedAt: Date.parse('2026-12-05T02:00:00Z') }),
      badge({ id: 'b', name: '第一次健走' }),
      badge({ id: 'c', name: '第一次騎車' }),
    ]);
    renderPage();
    await screen.findByRole('button', { name: /^第一次跑步/ });

    await userEvent.click(screen.getByRole('button', { name: copy.status.earned }));
    expect(screen.getByRole('button', { name: /^第一次跑步/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^第一次健走/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: copy.status.locked }));
    expect(screen.queryByRole('button', { name: /^第一次跑步/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^第一次健走/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^第一次騎車/ })).toBeInTheDocument();
  });

  it('AC-BADGE-09 類型篩選只選「連續達成」並套用，只顯示連續達成的徽章', async () => {
    mockBadges([
      badge({ id: 'a' }),
      badge({ id: 'b', name: '連續 4 週', category: 'streak' }),
      badge({ id: 'c', name: '2026 聖誕節', category: 'limited', group: 'other' }),
    ]);
    renderPage();
    await screen.findByRole('button', { name: /^第一次紀錄/ });

    await userEvent.click(screen.getByRole('button', { name: copy.filter }));
    await userEvent.click(screen.getByRole('button', { name: copy.category.streak }));
    await userEvent.click(screen.getByRole('button', { name: copy.filterSheet.apply }));

    expect(screen.queryByRole('button', { name: /^第一次紀錄/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^2026 聖誕節/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^連續 4 週/ })).toBeInTheDocument();
  });

  it('清單切換鈕可在圖鑑與清單之間切換，清單顯示說明', async () => {
    mockBadges([badge({ description: '第一次完成一筆紀錄' })]);
    renderPage();
    await screen.findByRole('button', { name: /^第一次紀錄/ });
    expect(screen.queryByText('第一次完成一筆紀錄')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: copy.toList }));
    expect(screen.getByText('第一次完成一筆紀錄')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: copy.toGrid }));
    expect(screen.queryByText('第一次完成一筆紀錄')).not.toBeInTheDocument();
  });

  it('收集進度顯示已取得佔全部的百分比', async () => {
    mockBadges([
      badge({ id: 'a', earnedAt: Date.parse('2026-12-05T02:00:00Z') }),
      badge({ id: 'b' }),
    ]);
    renderPage();

    expect(await screen.findByText(`${copy.collectProgress} 50%`)).toBeInTheDocument();
  });

  it('AC-BADGE-11 上架 11 枚、取得 3 枚時收集進度 27%，搜尋「跑步」後仍是 27%', async () => {
    const earnedAt = Date.parse('2026-12-05T02:00:00Z');
    const all = Array.from({ length: 11 }, (_, index) =>
      badge({
        id: `b${index}`,
        name: index < 2 ? `跑步 ${index}` : `徽章 ${index}`,
        earnedAt: index < 3 ? earnedAt : null,
      }),
    );
    vi.spyOn(badgeApi, 'getBadges').mockImplementation(async ({ q }) => ({
      items: q ? all.filter((item) => item.name.includes(q)) : all,
    }));
    renderPage();
    expect(await screen.findByText(`${copy.collectProgress} 27%`)).toBeInTheDocument();

    await userEvent.type(screen.getByRole('searchbox'), '跑步');
    expect(await screen.findAllByRole('button', { name: /^跑步/ })).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /^徽章/ })).not.toBeInTheDocument();
    expect(screen.getByText(`${copy.collectProgress} 27%`)).toBeInTheDocument();
  });

  it('AC-BADGE-06 搜尋「跑步」只顯示名稱含「跑步」的徽章，並顯示符合數量', async () => {
    vi.spyOn(badgeApi, 'getBadges').mockImplementation(sampleGetBadges);
    renderPage();
    await screen.findByRole('list', { name: copy.group.record });

    await userEvent.type(screen.getByRole('searchbox', { name: copy.search }), '跑步');

    const status = await screen.findByText(/找到 \d+ 個「跑步」徽章/);
    expect(status).toBeInTheDocument();
    const cards = screen.getAllByRole('button', { name: /，(已取得|未取得)$/ });
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) expect(card.getAttribute('aria-label')).toContain('跑步');
  });

  it('搜尋沒有符合時顯示空結果訊息，輸入仍可再編輯', async () => {
    vi.spyOn(badgeApi, 'getBadges').mockImplementation(sampleGetBadges);
    renderPage();
    await screen.findByRole('list', { name: copy.group.record });
    const input = screen.getByRole('searchbox', { name: copy.search });

    await userEvent.type(input, '不存在');
    expect(await screen.findByText(copy.noMatch('不存在'))).toBeInTheDocument();

    await userEvent.type(input, '的徽章');
    expect(input).toHaveValue('不存在的徽章');
    await userEvent.click(screen.getByRole('button', { name: copy.clearSearch }));
    expect(await screen.findByRole('list', { name: copy.group.record })).toBeInTheDocument();
  });

  it('沒有任何徽章時顯示空狀態', async () => {
    mockBadges([]);
    renderPage();

    expect(await screen.findByText(copy.emptyTitle)).toBeInTheDocument();
  });

  it('NFR-COM-08 載入失敗顯示一般用語與重試，不顯示錯誤碼', async () => {
    const spy = vi.spyOn(badgeApi, 'getBadges').mockRejectedValueOnce(new Error('E_500'));
    renderPage();

    expect(await screen.findByText(zhTW.state.errorTitle)).toBeInTheDocument();
    expect(screen.queryByText(/E_500/)).not.toBeInTheDocument();

    spy.mockResolvedValue({ items: [badge()] });
    await userEvent.click(screen.getByRole('button', { name: zhTW.state.retry }));
    expect(await screen.findByRole('list', { name: copy.group.record })).toBeInTheDocument();
  });

  it('NFR-COM-08 載入超過 300 ms 才顯示載入中', () => {
    vi.useFakeTimers();
    vi.spyOn(badgeApi, 'getBadges').mockReturnValue(new Promise(() => undefined));
    renderPage();

    act(() => vi.advanceTimersByTime(299));
    expect(screen.queryByText(zhTW.state.loading)).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByText(zhTW.state.loading)).toBeInTheDocument();
  });
});

describe('新獲得分區', () => {
  it('還沒看過的徽章第一次進列表放在「新獲得」區並帶 NEW，再進來回到原本分區', async () => {
    mockBadges([badge({ id: 'christmas-2026', name: '2026 聖誕節', group: 'other' })]);
    grantBadges(['christmas-2026']);
    const first = renderPage();

    const section = await screen.findByRole('region', { name: copy.newLabel });
    const label = `${copy.cardLabel('2026 聖誕節', true)}，${copy.newLabel}`;
    expect(within(section).getByRole('button', { name: label })).toBeInTheDocument();
    expect(within(section).getByText(copy.earnedOverlay.newMark)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: copy.group.other })).not.toBeInTheDocument();

    first.unmount();
    renderPage();

    const other = await screen.findByRole('region', { name: copy.group.other });
    expect(
      within(other).getByRole('button', { name: copy.cardLabel('2026 聖誕節', true) }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: copy.newLabel })).not.toBeInTheDocument();
    expect(screen.queryByText(copy.earnedOverlay.newMark)).not.toBeInTheDocument();
  });
});

describe('徽章說明卡', () => {
  it('AC-BADGE-04 累計 98 公里時，「跑步 100 公里」說明卡顯示「98 / 100 公里」', async () => {
    mockBadges([
      badge({
        id: 'run100',
        name: '跑步 100 公里',
        description: '累計跑步達 100 公里',
        progress: 98,
        target: 100,
        unit: 'km',
      }),
    ]);
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: /^跑步 100 公里/ }));

    const dialog = await screen.findByRole('dialog', { name: '跑步 100 公里' });
    expect(within(dialog).getAllByText('98 / 100 公里').length).toBeGreaterThan(0);
    const bar = within(dialog).getByRole('progressbar', { name: '98 / 100 公里' });
    expect((bar as HTMLProgressElement).value).toBe(98);
    expect((bar as HTMLProgressElement).max).toBe(100);
    expect(within(dialog).getByText(copy.detail.lockedLabel)).toBeInTheDocument();
    expect(within(dialog).getByText('累計跑步達 100 公里')).toBeInTheDocument();
  });

  it('FR-BADGE-03 未取得的單次條件徽章沒有進度資料時，顯示「0 / 1 次」', async () => {
    mockBadges([badge({ name: '第一次健走', progress: null, target: 1, unit: 'times' })]);
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: /^第一次健走/ }));

    const dialog = await screen.findByRole('dialog', { name: '第一次健走' });
    expect(within(dialog).getByText('取得條件：')).toBeInTheDocument();
    expect(within(dialog).getByText('目前進度：')).toBeInTheDocument();
    expect(within(dialog).getAllByText('0 / 1 次').length).toBeGreaterThan(0);
  });

  it('FR-BADGE-03 已取得的說明卡顯示獲得時間，沒有鎖定標示', async () => {
    mockBadges([
      badge({ name: '第一次跑步', earnedAt: Date.parse('2026-12-05T02:30:00Z'), progress: 1 }),
    ]);
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: /^第一次跑步/ }));

    const dialog = await screen.findByRole('dialog', { name: '第一次跑步' });
    expect(within(dialog).getByText(/獲得日期：2026\.12\.05/)).toBeInTheDocument();
    expect(within(dialog).queryByText(copy.detail.lockedLabel)).not.toBeInTheDocument();
  });

  it('可以關閉說明卡', async () => {
    mockBadges([badge()]);
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: /^第一次紀錄/ }));
    const dialog = await screen.findByRole('dialog', { name: '第一次紀錄' });

    await userEvent.click(within(dialog).getByRole('button', { name: copy.detail.close }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

function scrollTo(scrollTop: number) {
  const scroller = screen.getByTestId('badge-scroller');
  Object.defineProperty(scroller, 'scrollTop', { configurable: true, value: scrollTop });
  fireEvent.scroll(scroller);
  return scroller.style.getPropertyValue('--collapse');
}

const title = () => screen.getByRole('heading', { level: 1 });

describe('捲動時收合收集進度', () => {
  it('收集進度跟著捲動量往上收，圓圈看不見後標題右邊才顯示百分比', () => {
    renderPage();

    expect(scrollTo(40)).toBe('40px');
    expect(title()).not.toHaveTextContent('%');

    // 圓圈還看得到一點點時不顯示
    expect(scrollTo(116)).toBe('116px');
    expect(title()).not.toHaveTextContent('%');

    expect(scrollTo(500)).toBe('136px');
    expect(title()).toHaveTextContent('%');

    expect(scrollTo(0)).toBe('0px');
    expect(title()).not.toHaveTextContent('%');
  });

  it('在標題列與搜尋列上滾動不捲頁面，在收集進度與徽章區可以', () => {
    renderPage();

    // fireEvent 回傳 false 代表預設行為（捲動）被擋掉
    expect(fireEvent.wheel(title(), { deltaY: 100 })).toBe(false);
    expect(fireEvent.wheel(screen.getByRole('searchbox'), { deltaY: 100 })).toBe(false);
    expect(fireEvent.wheel(screen.getByTestId('collect-card'), { deltaY: 100 })).toBe(true);
    expect(fireEvent.wheel(screen.getByTestId('badge-scroller'), { deltaY: 100 })).toBe(true);
  });
});

describe('徽章頁的返回鍵', () => {
  it('回到上一頁（例如完成運動畫面），不是固定回首頁', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/', '/result', '/badges']} initialIndex={2}>
          <Routes>
            <Route path="/" element={<p>首頁</p>} />
            <Route path="/result" element={<p>完成運動畫面</p>} />
            <Route path="/badges" element={<BadgeListPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: zhTW.nav.back }));
    expect(await screen.findByText('完成運動畫面')).toBeInTheDocument();
  });
});
