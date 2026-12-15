// 在瀏覽器讀匯入檔，取出開始、結束時間與距離帶進建立表單。
// 距離由軌跡點計算（shared/import-mapping.md）。上傳、保存軌跡、重複提示屬 #32

export const MAX_FILE_BYTES = 20 * 1024 * 1024; // FR-REC-02

export type ImportSource = 'gpx' | 'fit' | 'healthkit';
export type ImportedActivity = { startedAt: number; endedAt: number; distanceM: number };
export type ImportErrorReason = 'type' | 'size' | 'broken' | 'empty';

export class ImportError extends Error {
  readonly reason: ImportErrorReason;

  constructor(reason: ImportErrorReason) {
    super(reason);
    this.reason = reason;
  }
}

export const ACCEPT: Record<ImportSource, string> = {
  gpx: '.gpx',
  fit: '.fit',
  healthkit: '.xml,.zip',
};

type Point = { at: number; lat: number; lon: number };

const EARTH_RADIUS_M = 6_371_000;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

function between(a: Point, b: Point): number {
  const half =
    Math.sin(radians(b.lat - a.lat) / 2) ** 2 +
    Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(radians(b.lon - a.lon) / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(half));
}

const length = (points: Point[]) =>
  points.slice(1).reduce((sum, point, index) => sum + between(points[index], point), 0);

function parseXml(text: string, forbidden: RegExp): Document {
  if (forbidden.test(text)) throw new ImportError('broken');
  const document = new DOMParser().parseFromString(text, 'application/xml');
  if (document.getElementsByTagName('parsererror').length > 0) throw new ImportError('broken');
  return document;
}

function parseGpx(text: string): ImportedActivity {
  // GPX 不需要 DOCTYPE；拒絕外部實體參照（NFR-REC-03）
  const document = parseXml(text, /<!DOCTYPE|<!ENTITY/i);
  const segments = [...document.getElementsByTagName('trkseg')].map((segment) =>
    [...segment.getElementsByTagName('trkpt')]
      .map((node) => ({
        at: Date.parse(node.getElementsByTagName('time')[0]?.textContent ?? ''),
        lat: Number(node.getAttribute('lat') ?? Number.NaN),
        lon: Number(node.getAttribute('lon') ?? Number.NaN),
      }))
      .filter((point) => [point.at, point.lat, point.lon].every(Number.isFinite)),
  );
  const times = segments.flat().map((point) => point.at);
  if (times.length === 0) throw new ImportError('empty');
  return {
    startedAt: times[0],
    endedAt: times[times.length - 1],
    distanceM: segments.reduce((sum, points) => sum + length(points), 0),
  };
}

// FIT 是二進位格式：先有欄位定義訊息，之後的資料訊息照定義排列。只取 record（編號 20）
const FIT_EPOCH_SEC = 631_065_600; // 1989-12-31T00:00:00Z
const RECORD = 20;
const INVALID_U32 = 0xffffffff;
const INVALID_S32 = 0x7fffffff;

type FitDefinition = {
  message: number;
  isLittle: boolean;
  fields: { id: number; size: number }[];
  extra: number;
};

function parseFit(buffer: ArrayBuffer): ImportedActivity {
  const view = new DataView(buffer);
  const headerSize = buffer.byteLength >= 12 ? view.getUint8(0) : 0;
  if (headerSize < 12 || view.getUint32(8, false) !== 0x2e464954) throw new ImportError('broken');
  const end = headerSize + view.getUint32(4, true);
  if (end > buffer.byteLength) throw new ImportError('broken');

  const definitions = new Map<number, FitDefinition>();
  const times: number[] = [];
  const points: Point[] = [];
  let recordedM = 0;
  let lastTime = 0;
  let offset = headerSize;

  while (offset < end) {
    const header = view.getUint8(offset++);
    const isCompressed = (header & 0x80) !== 0;
    const local = isCompressed ? (header >> 5) & 0x3 : header & 0x0f;

    if (!isCompressed && (header & 0x40) !== 0) {
      const isLittle = view.getUint8(offset + 1) === 0;
      const message = view.getUint16(offset + 2, isLittle);
      const count = view.getUint8(offset + 4);
      offset += 5;
      const fields = [];
      for (let i = 0; i < count; i += 1, offset += 3) {
        fields.push({ id: view.getUint8(offset), size: view.getUint8(offset + 1) });
      }
      let extra = 0;
      if ((header & 0x20) !== 0) {
        const developerCount = view.getUint8(offset++);
        for (let i = 0; i < developerCount; i += 1, offset += 3) extra += view.getUint8(offset + 1);
      }
      definitions.set(local, { message, isLittle, fields, extra });
      continue;
    }

    const definition = definitions.get(local);
    if (!definition) throw new ImportError('broken');
    let time: number | null = null;
    let lat: number | null = null;
    let lon: number | null = null;
    for (const { id, size } of definition.fields) {
      if (size === 4) {
        const value = view.getUint32(offset, definition.isLittle);
        const signed = view.getInt32(offset, definition.isLittle);
        if (id === 253 && value !== INVALID_U32) time = value;
        if (definition.message === RECORD) {
          if (id === 0 && signed !== INVALID_S32) lat = signed * (180 / 2 ** 31);
          if (id === 1 && signed !== INVALID_S32) lon = signed * (180 / 2 ** 31);
          // 沒有定位（室內）時改用裝置累計距離，單位是公分
          if (id === 5 && value !== INVALID_U32) recordedM = value / 100;
        }
      }
      offset += size;
    }
    offset += definition.extra;
    // 壓縮時間戳：header 低 5 位元是相對上一個時間的秒數
    if (isCompressed) time = lastTime + (((header & 0x1f) - (lastTime & 0x1f) + 32) & 0x1f);
    if (time === null) continue;
    lastTime = time;
    if (definition.message !== RECORD) continue;
    const at = (time + FIT_EPOCH_SEC) * 1000;
    times.push(at);
    if (lat !== null && lon !== null) points.push({ at, lat, lon });
  }

  if (times.length === 0) throw new ImportError('empty');
  return {
    startedAt: times[0],
    endedAt: times[times.length - 1],
    distanceM: points.length > 1 ? length(points) : recordedM,
  };
}

const HEALTH_TYPES = ['Running', 'Cycling', 'Walking'].map(
  (type) => `HKWorkoutActivityType${type}`,
);
const METERS: Record<string, number> = { m: 1, km: 1000, mi: 1609.344 };

// Apple 的日期是「2026-12-12 07:00:00 +0800」
const healthDate = (text: string | null) =>
  Date.parse((text ?? '').replace(/^(\S+) (\S+) ([+-]\d{2})(\d{2})$/, '$1T$2$3:$4'));

function workoutDistance(workout: Element): number {
  const statistic = [...workout.getElementsByTagName('WorkoutStatistics')].find((node) =>
    node.getAttribute('type')?.startsWith('HKQuantityTypeIdentifierDistance'),
  );
  // 舊版匯出把距離放在 Workout 的屬性
  const value = statistic?.getAttribute('sum') ?? workout.getAttribute('totalDistance');
  const unit = statistic?.getAttribute('unit') ?? workout.getAttribute('totalDistanceUnit');
  return Number(value ?? 0) * (METERS[unit ?? ''] ?? 0);
}

// 匯出檔是整份健康紀錄，取最新的一筆跑步、自行車或健走
function parseHealth(text: string): ImportedActivity {
  // Apple 的 export.xml 本身帶 DOCTYPE，只拒絕實體宣告
  const document = parseXml(text, /<!ENTITY/i);
  const [latest] = [...document.getElementsByTagName('Workout')]
    .filter((node) => HEALTH_TYPES.includes(node.getAttribute('workoutActivityType') ?? ''))
    .map((node) => ({
      startedAt: healthDate(node.getAttribute('startDate')),
      endedAt: healthDate(node.getAttribute('endDate')),
      distanceM: workoutDistance(node),
    }))
    .filter((item) => Number.isFinite(item.startedAt) && Number.isFinite(item.endedAt))
    .toSorted((a, b) => b.startedAt - a.startedAt);
  if (!latest) throw new ImportError('empty');
  return latest;
}

// 從 zip 的目錄找出健康紀錄的 XML（檔名會隨手機語言不同，排除臨床文件 export_cda）
async function unzipHealthXml(buffer: ArrayBuffer): Promise<string> {
  const view = new DataView(buffer);
  let end = buffer.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) throw new ImportError('broken');

  let entry = view.getUint32(end + 16, true);
  for (let i = view.getUint16(end + 10, true); i > 0; i -= 1) {
    const method = view.getUint16(entry + 10, true);
    const size = view.getUint32(entry + 20, true);
    const nameLength = view.getUint16(entry + 28, true);
    const name = new TextDecoder().decode(new Uint8Array(buffer, entry + 46, nameLength));
    const local = view.getUint32(entry + 42, true);
    entry += 46 + nameLength + view.getUint16(entry + 30, true) + view.getUint16(entry + 32, true);
    if (!name.endsWith('.xml') || name.endsWith('export_cda.xml')) continue;

    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const data = new Uint8Array(buffer, start, size);
    if (method === 0) return new TextDecoder().decode(data);
    const inflated = new Response(data).body!.pipeThrough(new DecompressionStream('deflate-raw'));
    return new Response(inflated).text();
  }
  throw new ImportError('empty');
}

export async function parseActivityFile(
  file: File,
  source: ImportSource,
): Promise<ImportedActivity> {
  const name = file.name.toLowerCase();
  if (!ACCEPT[source].split(',').some((extension) => name.endsWith(extension))) {
    throw new ImportError('type');
  }
  if (file.size > MAX_FILE_BYTES) throw new ImportError('size');

  try {
    let result: ImportedActivity;
    if (source === 'fit') result = parseFit(await file.arrayBuffer());
    else if (source === 'gpx') result = parseGpx(await file.text());
    else {
      result = parseHealth(
        name.endsWith('.zip') ? await unzipHealthXml(await file.arrayBuffer()) : await file.text(),
      );
    }
    // 沒有距離或時間沒有前進的紀錄無法建立
    if (!(result.distanceM > 0) || !(result.endedAt > result.startedAt)) {
      throw new ImportError('empty');
    }
    return result;
  } catch (error) {
    // 截斷的二進位檔會在讀取時丟出 RangeError 等
    throw error instanceof ImportError ? error : new ImportError('broken');
  }
}
