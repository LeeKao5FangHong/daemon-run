import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/apiError';
import { getToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { recordingApi } from '../api';
import type { GeoFix, LocationError } from '../geo/locationSource';
import { recordingStore } from '../store';
import { CreateRecordPage } from './CreateRecordPage';
import { LiveRecordPage } from './LiveRecordPage';

const geo = vi.hoisted(() => ({
  emit: (_fix: GeoFix) => undefined as void,
  fail: (_error: LocationError) => undefined as void,
}));
vi.mock('../geo/getLocationSource', async () => {
  const { fakeLocationSource } = await import('../geo/fakeLocationSource');
  const fake = fakeLocationSource();
  geo.emit = fake.emit;
  geo.fail = fake.fail;
  return { getLocationSource: () => fake.source };
});

// 目前登入者（暫存只處理自己的紀錄）
const USER_ID = 'user-1';
vi.mock('@/features/user', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useAuth: () => ({ user: { id: USER_ID } }),
}));

const START = new Date(2026, 11, 13, 8, 0, 0).getTime();
const MIN = 60_000;
const copy = zhTW.workout;
const CREATED = {
  activityId: 'x',
  version: 1,
  kcal: 321,
  brokenRecords: [],
  badges: [],
  coins: { items: [], isTooOld: false },
};

let lat = 25;
const fixNow = (extra: Partial<GeoFix> = {}): GeoFix => ({
  t: Date.now(),
  lat,
  lon: 121.5,
  altM: null,
  hAccM: 5,
  vAccM: null,
  speedMps: null,
  ...extra,
});

const flush = () => act(async () => void (await vi.advanceTimersByTimeAsync(0)));
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const pressDialog = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name, hidden: true }));
const emit = (fix: GeoFix) => act(() => geo.emit(fix));

// 每分鐘往北移動 stepDeg 並送出一點（0.0005 度約 55.6 m）。
// 時間直接跳到下一分鐘前 1 秒再前進 1 秒，計時器只更新一次，測試才不會太慢
async function moveMinutes(minutes: number, stepDeg = 0.0005, extra: Partial<GeoFix> = {}) {
  for (let i = 0; i < minutes; i += 1) {
    vi.setSystemTime(Date.now() + MIN - 1000);
    advance(1000);
    lat += stepDeg;
    emit(fixNow(extra));
  }
  await flush();
}

function renderRoutes(state: unknown) {
  const router = createMemoryRouter(
    [
      { path: '/workout/live/:activityType', element: <LiveRecordPage /> },
      { path: '/', element: <p>首頁內容</p> },
      { path: '/record/new', element: <p>建立紀錄頁</p> },
    ],
    { initialEntries: [{ pathname: '/workout/live/run', state }] },
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

// 定位穩定、按開始運動並倒數完，送出第一個定位點
async function startGps(type = 'run') {
  const router = createMemoryRouter(
    [
      { path: '/workout/live/:activityType', element: <LiveRecordPage /> },
      { path: '/', element: <p>首頁內容</p> },
      { path: '/record/new', element: <CreateRecordPage /> },
    ],
    { initialEntries: [{ pathname: `/workout/live/${type}`, state: { gps: 'stable' } }] },
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  click(zhTW.home.start);
  for (let i = 0; i < 4; i += 1) advance(1000);
  await flush();
  emit(fixNow());
  return router;
}

async function finishAndSettle() {
  click(copy.finish);
  await act(async () => {
    pressDialog(copy.settle);
    await vi.advanceTimersByTimeAsync(0);
  });
  await flush();
  await submitForm();
}

// 結算後停在建立紀錄頁（GPS 的量測值已帶入）：按建立、在提示窗確認才上傳
async function submitForm() {
  if (!screen.queryByText(zhTW.detail.source.web_gps)) return;
  click(zhTW.record.create);
  await act(async () => {
    const dialog = screen.getByRole('dialog', { hidden: true });
    fireEvent.click(within(dialog).getByRole('button', { name: zhTW.record.create, hidden: true }));
    await vi.advanceTimersByTimeAsync(0);
  });
  await flush();
}

const stored = async () => recordingStore.list();

beforeEach(async () => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
  lat = 25;
  for (const meta of await recordingStore.list()) await recordingStore.remove(meta.id);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('GPS 即時紀錄', { timeout: 20_000 }, () => {
  it('AC-REC-15 跑步沒有高度：顯示時間、距離、配速，爬升顯示「—」，沒有熱量', async () => {
    await startGps('run');
    await moveMinutes(10);

    const panel = screen.getByText(`${copy.distance} km`).closest('dl') as HTMLElement;
    expect(panel).toHaveTextContent('0.56');
    expect(panel).toHaveTextContent(`${copy.pace} /km`);
    expect(panel).toHaveTextContent(/\d+'\d{2}"/);
    expect(screen.getByText(`${copy.ascent} m`).nextElementSibling).toHaveTextContent('—');
    expect(screen.getByRole('timer')).toHaveTextContent('00:10:00');
    for (const text of ['熱量', '大卡', 'kcal']) {
      expect(screen.queryByText(new RegExp(text))).not.toBeInTheDocument();
    }
  });

  it('測試用的「＋10 分鐘」鈕在 GPS 紀錄也能用，結算時算進去', async () => {
    const upload = vi.spyOn(recordingApi, 'uploadGpsActivity').mockResolvedValue(CREATED);
    await startGps('run');
    await moveMinutes(1);

    click('測試：＋10 分鐘');
    advance(1000);
    expect(screen.getByRole('timer')).toHaveTextContent('00:11:01');
    await finishAndSettle();

    const [body] = upload.mock.calls[0] ?? [];
    expect(body && body.endedAt - body.startedAt).toBeGreaterThanOrEqual(11 * MIN);
  });

  it('FR-REC-08 測試用的「＋10 分鐘」鈕補上對應距離，配速與上傳的軌跡維持合理', async () => {
    const upload = vi.spyOn(recordingApi, 'uploadGpsActivity').mockResolvedValue(CREATED);
    await startGps('run');
    await moveMinutes(1);

    click('測試：＋10 分鐘');
    click('測試：＋10 分鐘');
    advance(1000);
    // 原本 1 分鐘約 56 m，每按一次多約 1.7 km
    const panel = screen.getByText(`${copy.distance} km`).closest('dl') as HTMLElement;
    expect(panel).toHaveTextContent('3.42');
    expect(panel).toHaveTextContent(/6'\d{2}"/);

    await finishAndSettle();
    const [body] = upload.mock.calls[0] ?? [];
    const times = body?.track.t ?? [];
    expect(times).toHaveLength(122);
    expect(times).toEqual(times.toSorted((a, b) => a - b));
    expect(times[0]).toBeGreaterThanOrEqual(body?.startedAt ?? Infinity);
  });

  it('FR-REC-08 開始的前 10 秒不顯示速度，避免定位飄移換算成誇張數值', async () => {
    await startGps('ride');
    const speed = () => screen.getByText(`${copy.speed} km/h`).parentElement?.textContent;

    // 2 秒後飄了約 55 公尺
    advance(2000);
    lat += 0.0005;
    emit(fixNow());
    expect(speed()).toContain('—');

    advance(10_000);
    emit(fixNow());
    expect(speed()).not.toContain('—');
  });

  it('AC-REC-18 紀錄中不送出任何請求，按結束後只上傳一次並顯示結果畫面', async () => {
    const upload = vi.spyOn(recordingApi, 'uploadGpsActivity').mockResolvedValue(CREATED);
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    await startGps();
    await moveMinutes(20);

    expect(upload).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    await finishAndSettle();

    expect(upload).toHaveBeenCalledTimes(1);
    expect(screen.getByText(copy.resultTitle)).toBeInTheDocument();
    expect(screen.getByText('321')).toBeInTheDocument();
    // 伺服器回傳成功後才刪除暫存
    expect(await stored()).toEqual([]);
  });

  it('結束並結算後先到建立紀錄頁，時間、距離帶入且不能改，按建立才上傳標題', async () => {
    const upload = vi.spyOn(recordingApi, 'uploadGpsActivity').mockResolvedValue(CREATED);
    await startGps('run');
    await moveMinutes(12);
    click(copy.finish);
    await act(async () => {
      pressDialog(copy.settle);
      await vi.advanceTimersByTimeAsync(0);
    });
    await flush();

    expect(upload).not.toHaveBeenCalled();
    expect(screen.getByText('00:12:00')).toBeInTheDocument();
    expect(screen.getByText('0.67')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: zhTW.record.fields.distance })).toBeNull();
    fireEvent.change(screen.getByRole('textbox', { name: zhTW.record.fields.title }), {
      target: { value: '晚跑' },
    });
    await submitForm();

    expect(upload.mock.calls[0]?.[0].title).toBe('晚跑');
    expect(screen.getByText(copy.resultTitle)).toBeInTheDocument();
  });

  it('結算頁顯示上傳回應中這次獲得的徽章，收回的不算', async () => {
    vi.spyOn(recordingApi, 'uploadGpsActivity').mockResolvedValue({
      ...CREATED,
      badges: [
        { badgeId: 'run-100km', action: 'grant' },
        { badgeId: 'calories-300', action: 'revoke' },
      ],
    });
    await startGps();
    await moveMinutes(12);
    await finishAndSettle();
    // 徽章資料載入、開場 2 秒、徽章停到中間
    for (const ms of [100, 2000, 1300]) {
      await act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
    }

    expect(
      screen.getByRole('dialog', { name: new RegExp(`^${zhTW.badge.earnedOverlay.label}`) }),
    ).toHaveAccessibleName(/跑步 100 公里/);
    expect(screen.queryByText(/累計 300 大卡/)).not.toBeInTheDocument();
  });

  it('AC-TRD-04 結算頁列出上傳回應中這筆打破的個人紀錄；沒有打破時不顯示', async () => {
    const upload = vi.spyOn(recordingApi, 'uploadGpsActivity');
    upload.mockResolvedValue({ ...CREATED, brokenRecords: ['longestDuration'] });
    await startGps();
    await moveMinutes(12);
    await finishAndSettle();

    expect(screen.getByRole('heading', { name: copy.brokenRecordsTitle })).toBeInTheDocument();
    expect(screen.getByText(zhTW.trends.recordNames.duration)).toBeInTheDocument();
  });

  it('AC-TRD-08 上傳回應沒有破紀錄（例如第一筆）時，結算頁不顯示破紀錄', async () => {
    vi.spyOn(recordingApi, 'uploadGpsActivity').mockResolvedValue(CREATED);
    await startGps();
    await moveMinutes(12);
    await finishAndSettle();

    expect(screen.getByText(copy.resultTitle)).toBeInTheDocument();
    expect(screen.queryByText(copy.brokenRecordsTitle)).not.toBeInTheDocument();
  });

  it('AC-REC-19 暫停兩次各 5 分鐘：pauses 兩段、暫停中沒有定位點、距離不含暫停時走的路', async () => {
    const upload = vi.spyOn(recordingApi, 'uploadGpsActivity').mockResolvedValue(CREATED);
    await startGps('walk');
    await moveMinutes(10);
    for (let round = 0; round < 2; round += 1) {
      click(copy.pause);
      // 暫停中走了約 100 m，送來的點都不記錄
      await moveMinutes(5, 0.0002);
      click(copy.resume);
      await moveMinutes(10);
    }
    await finishAndSettle();

    const input = upload.mock.calls[0][0];
    expect(input.pauses).toHaveLength(2);
    for (const pause of input.pauses) {
      expect(input.track.t.some((t) => t > pause.from && t < pause.to)).toBe(false);
    }
    // 每分鐘 55.6 m：暫停時走的 200 m 不算，暫停前最後一點與繼續後第一點之間也不算（10 + 9 + 9 段）
    expect(screen.getByText('1.56')).toBeInTheDocument();
    const moving =
      input.endedAt - input.startedAt - input.pauses.reduce((s, p) => s + p.to - p.from, 0);
    expect(input.endedAt - input.startedAt - moving).toBe(10 * MIN);
  });

  it('上傳的定位點四捨五入（NFR-REC-06）', async () => {
    const upload = vi.spyOn(recordingApi, 'uploadGpsActivity').mockResolvedValue(CREATED);
    await startGps();
    emit(fixNow({ lat: 25.12345678912, altM: 12.345, hAccM: 4.06, speedMps: 2.3456 }));
    await moveMinutes(11);
    await finishAndSettle();

    const { track } = upload.mock.calls[0][0];
    expect(track.lat[1]).toBe(25.1234568);
    expect(track.altM[1]).toBe(12.3);
    expect(track.hAccM[1]).toBe(4.1);
    expect(track.speedMps[1]).toBe(2.35);
  });

  it('AC-REC-16 停在原地 30 分鐘：跳出對話框詢問是否還在運動，紀錄繼續', async () => {
    await startGps();
    await moveMinutes(5);
    await moveMinutes(29, 0);
    expect(screen.queryByRole('dialog', { name: copy.idleTitle })).not.toBeInTheDocument();
    await moveMinutes(2, 0);

    expect(screen.getByRole('dialog', { name: copy.idleTitle })).toBeInTheDocument();
    pressDialog(copy.stillMoving);
    advance(MIN);
    expect(screen.getByRole('timer')).toHaveTextContent('00:37:00');
  });

  it('AC-REC-08 停在原地 60 分鐘：自動結束，結束時間為開始閒置的時間點，endReason 為 idle_auto', async () => {
    const upload = vi.spyOn(recordingApi, 'uploadGpsActivity').mockResolvedValue(CREATED);
    await startGps();
    await moveMinutes(15);
    const idleStart = Date.now();
    await moveMinutes(61, 0);

    expect(upload).toHaveBeenCalledTimes(1);
    expect(upload.mock.calls[0][0]).toMatchObject({ endReason: 'idle_auto', endedAt: idleStart });
    expect(screen.getByText(copy.resultTitle)).toBeInTheDocument();
  });

  it('AC-REC-25 持續移動到 12 小時：自動結束，結束時間為開始後 12 小時，endReason 為 max_duration', async () => {
    const upload = vi.spyOn(recordingApi, 'uploadGpsActivity').mockResolvedValue(CREATED);
    await startGps();
    const startedAt = Date.now();
    // 每小時送一點（持續移動），用跳時間代替逐秒前進
    for (let hour = 1; hour <= 12; hour += 1) {
      vi.setSystemTime(startedAt + hour * 60 * MIN);
      lat += 0.1;
      emit(fixNow({ speedMps: 3 }));
      advance(1000);
      await flush();
    }
    await flush();

    expect(upload).toHaveBeenCalledTimes(1);
    const input = upload.mock.calls[0][0];
    expect(input.endReason).toBe('max_duration');
    expect(input.endedAt - input.startedAt).toBe(12 * 60 * MIN);
    expect(input.startedAt).toBe(startedAt);
  });

  it('AC-REC-07 按放棄並確認：手機暫存刪除，沒有送出任何請求，回到首頁', async () => {
    const upload = vi.spyOn(recordingApi, 'uploadGpsActivity');
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const router = await startGps();
    await moveMinutes(15);
    expect(await stored()).toHaveLength(1);

    click(copy.finish);
    pressDialog(copy.giveUpLink);
    await act(async () => pressDialog(copy.giveUp));
    await flush();

    expect(await stored()).toEqual([]);
    expect(upload).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe('/');
  });

  it.each([false, true])(
    'AC-REC-07 中途按返回並確認離開（暫停：%s）：手機暫存刪除，之後不會恢復',
    async (isPaused) => {
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      const router = await startGps();
      await moveMinutes(2);
      // 之前沒刪掉的紀錄中暫存也要一起清掉
      const [current] = await stored();
      await recordingStore.save({ ...current!, id: 'stale', startedAt: START - MIN });
      if (isPaused) click(copy.pause);
      await flush();
      expect(await stored()).toHaveLength(2);

      await act(async () => void (await router.navigate('/')));
      await flush();
      expect(router.state.location.pathname).toBe('/');
      expect(await stored()).toHaveLength(0);
    },
  );

  it('AC-REC-17 紀錄 8 分鐘按結束：先提示「繼續紀錄」或「捨棄」，捨棄後暫存刪除、沒有上傳', async () => {
    const upload = vi.spyOn(recordingApi, 'uploadGpsActivity');
    await startGps();
    await moveMinutes(8);

    click(copy.finish);
    expect(
      screen.getByRole('button', { name: copy.keepRecording, hidden: true }),
    ).toBeInTheDocument();
    pressDialog(copy.discard);
    await act(async () => pressDialog(copy.giveUp));
    await flush();

    expect(await stored()).toEqual([]);
    expect(upload).not.toHaveBeenCalled();
  });

  it('上傳失敗時保留暫存並可重試，重試用同一個 id', async () => {
    const upload = vi
      .spyOn(recordingApi, 'uploadGpsActivity')
      .mockRejectedValueOnce(new ApiError(0, 'network'))
      .mockResolvedValueOnce(CREATED);
    await startGps();
    await moveMinutes(12);
    await finishAndSettle();

    // 上傳失敗：小提示告知，留在建立紀錄頁，再按一次建立就重送
    expect(getToast()).toBe(zhTW.record.createError);
    expect(await stored()).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: zhTW.record.create, hidden: true }));
    await act(async () => {
      const dialog = screen.getByRole('dialog', { hidden: true });
      fireEvent.click(
        within(dialog).getByRole('button', { name: zhTW.record.create, hidden: true }),
      );
      await vi.advanceTimersByTimeAsync(0);
    });
    await flush();

    expect(upload.mock.calls[1][0].id).toBe(upload.mock.calls[0][0].id);
    expect(screen.getByText(copy.resultTitle)).toBeInTheDocument();
    expect(await stored()).toEqual([]);
  });

  it('伺服器回 not_found（id 屬於別人）時刪除暫存，不再重送', async () => {
    vi.spyOn(recordingApi, 'uploadGpsActivity').mockRejectedValue(new ApiError(404, 'not_found'));
    const router = await startGps();
    await moveMinutes(12);
    await finishAndSettle();

    expect(await stored()).toEqual([]);
    expect(router.state.location.pathname).toBe('/');
  });

  it('FR-REC-11 暫停中仍收到定位點：超過 30 秒也不顯示 GPS 訊號中斷', async () => {
    await startGps();
    await moveMinutes(2);
    click(copy.pause);
    await moveMinutes(3, 0);

    expect(screen.queryByText(copy.lostTitle)).not.toBeInTheDocument();
  });

  it('FR-REC-11 紀錄中最新定位點精度差於 50 m：顯示 GPS 訊號中斷，計時照常', async () => {
    await startGps();
    await moveMinutes(2);
    await moveMinutes(1, 0.0005, { hAccM: 80 });

    expect(screen.getByText(copy.lostTitle)).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('00:03:00');
  });

  it('AC-REC-08 暫停 65 分鐘後繼續、站著不動：不跳閒置詢問、不自動結束', async () => {
    const upload = vi.spyOn(recordingApi, 'uploadGpsActivity').mockResolvedValue(CREATED);
    await startGps();
    await moveMinutes(20);
    click(copy.pause);
    await flush();
    vi.setSystemTime(Date.now() + 65 * MIN);
    advance(1000);
    click(copy.resume);
    emit(fixNow({ speedMps: 0 }));
    advance(1000);
    await flush();

    expect(upload).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: copy.idleTitle })).not.toBeInTheDocument();
  });

  it('FR-REC-11 紀錄中定位回報無法取得：顯示 GPS 訊號中斷，計時照常', async () => {
    await startGps();
    await moveMinutes(2);
    act(() => geo.fail('unavailable'));
    advance(1000);

    expect(screen.getByText(copy.lostTitle)).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('00:02:01');
  });

  it('FR-REC-22 暫停中到 12 小時也自動結束，結束時間為開始後 12 小時，endReason 為 max_duration', async () => {
    const upload = vi.spyOn(recordingApi, 'uploadGpsActivity').mockResolvedValue(CREATED);
    await startGps();
    const startedAt = Date.now();
    await moveMinutes(15);
    click(copy.pause);
    await flush();
    vi.setSystemTime(startedAt + 12 * 60 * MIN);
    advance(1000);
    await flush();

    expect(upload).toHaveBeenCalledTimes(1);
    const input = upload.mock.calls[0][0];
    expect(input.endReason).toBe('max_duration');
    expect(input.endedAt - input.startedAt).toBe(12 * 60 * MIN);
  });

  it('FR-REC-19 閒置自動結束後未滿 10 分鐘：不上傳，刪除暫存並回到首頁', async () => {
    const upload = vi.spyOn(recordingApi, 'uploadGpsActivity');
    const router = await startGps();
    await moveMinutes(3);
    await moveMinutes(61, 0);

    expect(upload).not.toHaveBeenCalled();
    expect(await stored()).toEqual([]);
    expect(router.state.location.pathname).toBe('/');
  });

  it('一直沒收到第二個定位點就結束：刪除暫存，帶著時間到建立紀錄頁', async () => {
    const upload = vi.spyOn(recordingApi, 'uploadGpsActivity');
    const router = await startGps();
    vi.setSystemTime(Date.now() + 12 * MIN - 1000);
    advance(1000);
    await flush();
    await finishAndSettle();

    expect(upload).not.toHaveBeenCalled();
    expect(await stored()).toEqual([]);
    expect(router.state.location.pathname).toBe('/record/new');
    expect(router.state.location.state).toMatchObject({ activityType: 'run', durationSec: 720 });
  });

  it('伺服器回 duration_too_short 時刪除暫存，不再重送，回到首頁', async () => {
    const upload = vi
      .spyOn(recordingApi, 'uploadGpsActivity')
      .mockRejectedValue(new ApiError(422, 'duration_too_short'));
    const router = await startGps();
    await moveMinutes(12);
    await finishAndSettle();

    expect(upload).toHaveBeenCalledTimes(1);
    expect(await stored()).toEqual([]);
    expect(router.state.location.pathname).toBe('/');
  });

  it('NFR-REC-04 暫存寫不進去時改用記憶體版，照常結束並上傳', async () => {
    vi.spyOn(recordingStore, 'save').mockRejectedValueOnce(new Error('QuotaExceededError'));
    const upload = vi.spyOn(recordingApi, 'uploadGpsActivity').mockResolvedValue(CREATED);
    await startGps();
    await moveMinutes(12);
    await finishAndSettle();

    expect(upload).toHaveBeenCalledTimes(1);
    expect(upload.mock.calls[0][0].track.t).toHaveLength(13);
    expect(screen.getByText(copy.resultTitle)).toBeInTheDocument();
  });

  it('暫存記錄開始紀錄的使用者', async () => {
    await startGps();
    await moveMinutes(1);
    expect((await stored())[0].userId).toBe(USER_ID);
  });

  it('別人的紀錄中暫存不恢復，回到首頁', async () => {
    const id = 'other-1';
    await recordingStore.save({
      id,
      userId: 'someone-else',
      type: 'run',
      startedAt: START - 20 * MIN,
      pauses: [],
      pausedAt: null,
      status: 'recording',
      endedAt: null,
      endReason: null,
    });

    const router = renderRoutes({ gps: 'stable', resumeId: id });
    await flush();

    expect(router.state.location.pathname).toBe('/');
    expect(await stored()).toHaveLength(1);
  });

  it('AC-REC-27 重新開啟 App 後恢復紀錄：沿用開始時間與暫存的定位點', async () => {
    const id = 'resume-1';
    await recordingStore.save({
      id,
      userId: USER_ID,
      type: 'run',
      startedAt: START - 20 * MIN,
      pauses: [],
      pausedAt: null,
      status: 'recording',
      endedAt: null,
      endReason: null,
    });
    await recordingStore.appendChunk(id, 0, [
      { ...fixNow(), t: START - 20 * MIN },
      { ...fixNow(), t: START - 30_000, lat: 25.01 },
    ]);

    renderRoutes({ gps: 'stable', resumeId: id });
    await flush();

    expect(screen.queryByText(zhTW.home.start)).not.toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('00:20:00');
    expect(screen.getByText(`${copy.distance} km`).nextElementSibling).toHaveTextContent('1.11');
  });
});
