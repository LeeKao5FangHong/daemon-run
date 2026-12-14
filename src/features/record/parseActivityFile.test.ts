import { describe, expect, it } from 'vitest';

import { MAX_FILE_BYTES, parseActivityFile } from './parseActivityFile';

const START = Date.parse('2026-12-11T23:00:00Z');
const END = START + 20 * 60_000;
// 緯度差 0.009 度約 1000.8 公尺
const STEP_M = 1000.8;

const gpxPoint = (lat: number, at: number) =>
  `<trkpt lat="${lat}" lon="121.5"><time>${new Date(at).toISOString()}</time></trkpt>`;
const gpx = (...segments: string[]) =>
  `<?xml version="1.0"?><gpx version="1.1"><trk>${segments
    .map((points) => `<trkseg>${points}</trkseg>`)
    .join('')}</trk></gpx>`;
const walk = gpxPoint(25, START) + gpxPoint(25.009, END);

const file = (content: BlobPart, name: string) => new File([content], name);

const u32 = (value: number) => [0, 8, 16, 24].map((shift) => (value >>> shift) & 0xff);

const bytes = (length: number, fields: [number, number, number][]) => {
  const view = new DataView(new ArrayBuffer(length));
  for (const [offset, size, value] of fields) {
    if (size === 2) view.setUint16(offset, value, true);
    else view.setUint32(offset, value, true);
  }
  return new Uint8Array(view.buffer);
};

// 最小的 FIT 活動檔：record 訊息只有時間與經緯度
function fit(points: [number, number][]): Uint8Array<ArrayBuffer> {
  const body: number[] = [0x40, 0, 0, 20, 0, 3, 253, 4, 0x86, 0, 4, 0x85, 1, 4, 0x85];

  for (const [at, lat] of points) {
    body.push(0, ...u32(at / 1000 - 631065600));
    body.push(
      ...u32(Math.round(lat * (2 ** 31 / 180))),
      ...u32(Math.round(121.5 * (2 ** 31 / 180))),
    );
  }
  const header = [14, 0x10, 0, 0, ...u32(body.length), 0x2e, 0x46, 0x49, 0x54, 0, 0];
  return new Uint8Array([...header, ...body, 0, 0]);
}

const workout = (type: string, date: string, km: string) =>
  `<Workout workoutActivityType="HKWorkoutActivityType${type}" startDate="${date} 07:00:00 +0800" endDate="${date} 07:20:00 +0800">` +
  `<WorkoutStatistics type="HKQuantityTypeIdentifierDistanceWalkingRunning" sum="${km}" unit="km"/></Workout>`;
// Apple 匯出的 export.xml 開頭帶有 DOCTYPE
const health = (...workouts: string[]) =>
  `<?xml version="1.0"?><!DOCTYPE HealthData [<!ELEMENT HealthData ANY>]><HealthData>${workouts.join('')}</HealthData>`;

// 單一檔案、不壓縮或 deflate 的 zip
async function zip(name: string, text: string, method: 0 | 8) {
  const raw = new TextEncoder().encode(text);
  const data =
    method === 0
      ? raw
      : new Uint8Array(
          await new Response(
            new Response(raw).body!.pipeThrough(new CompressionStream('deflate-raw')),
          ).arrayBuffer(),
        );
  const path = new TextEncoder().encode(name);
  const local = bytes(30, [
    [0, 4, 0x04034b50],
    [8, 2, method],
    [18, 4, data.length],
    [26, 2, path.length],
  ]);
  const central = bytes(46, [
    [0, 4, 0x02014b50],
    [10, 2, method],
    [20, 4, data.length],
    [28, 2, path.length],
  ]);
  const end = bytes(22, [
    [0, 4, 0x06054b50],
    [10, 2, 1],
    [16, 4, local.length + path.length + data.length],
  ]);
  return file(new Blob([local, path, data, central, path, end]), 'export.zip');
}

describe('解析匯入檔案', () => {
  it('GPX：取頭尾時間，距離由軌跡點計算', async () => {
    const result = await parseActivityFile(file(gpx(walk), 'a.gpx'), 'gpx');

    expect(result.startedAt).toBe(START);
    expect(result.endedAt).toBe(END);
    expect(result.distanceM).toBeCloseTo(STEP_M, 0);
  });

  it('GPX：段落之間的空隙不算距離', async () => {
    const two = gpx(walk, gpxPoint(26, END + 1000) + gpxPoint(26.009, END + 2000));

    const result = await parseActivityFile(file(two, 'a.gpx'), 'gpx');

    expect(result.distanceM).toBeCloseTo(STEP_M * 2, 0);
  });

  it('FIT：讀 record 的時間與位置', async () => {
    const result = await parseActivityFile(
      file(
        fit([
          [START, 25],
          [END, 25.009],
        ]),
        'a.fit',
      ),
      'fit',
    );

    expect(result.startedAt).toBe(START);
    expect(result.endedAt).toBe(END);
    expect(result.distanceM).toBeCloseTo(STEP_M, 0);
  });

  it('Apple 健康：取最新的一筆跑步、自行車或健走', async () => {
    const xml = health(
      workout('Running', '2026-12-10', '3'),
      workout('Walking', '2026-12-12', '1.5'),
      workout('Yoga', '2026-12-13', '9'),
    );

    const result = await parseActivityFile(file(xml, 'export.xml'), 'healthkit');

    expect(result).toEqual({
      startedAt: Date.parse('2026-12-12T07:00:00+08:00'),
      endedAt: Date.parse('2026-12-12T07:20:00+08:00'),
      distanceM: 1500,
    });
  });

  it.each([0, 8] as const)('Apple 健康：可讀 zip（壓縮方式 %i）', async (method) => {
    const archive = await zip(
      'apple_health_export/export.xml',
      health(workout('Running', '2026-12-12', '4.5')),
      method,
    );

    await expect(parseActivityFile(archive, 'healthkit')).resolves.toMatchObject({
      distanceM: 4500,
    });
  });

  it.each([
    ['副檔名不符', file('x', 'a.jpg'), 'type'],
    ['超過 20 MB', file(new Uint8Array(MAX_FILE_BYTES + 1), 'a.gpx'), 'size'],
    ['XML 毀損', file('<gpx><trk>', 'a.gpx'), 'broken'],
    [
      '外部實體參照',
      file(`<!DOCTYPE gpx [<!ENTITY x SYSTEM "a">]>${gpx(walk)}`, 'a.gpx'),
      'broken',
    ],
    ['沒有軌跡點', file(gpx(''), 'a.gpx'), 'empty'],
  ])('GPX %s 時回報錯誤', async (_, input, reason) => {
    await expect(parseActivityFile(input, 'gpx')).rejects.toMatchObject({ reason });
  });

  it('FIT 內容不是 FIT 時回報毀損', async () => {
    await expect(parseActivityFile(file('not a fit', 'a.fit'), 'fit')).rejects.toMatchObject({
      reason: 'broken',
    });
  });
});
