import type { GeoFix, LocationSource } from './locationSource';

const num = (text: string | null | undefined): number | null => {
  if (text === null || text === undefined || text.trim() === '') return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
};

// 讀出 GPX 的 trkpt（經緯度、高度、時間）。沒有時間的點以前一點 + 1 秒補上
export function parseGpx(text: string): GeoFix[] {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  const points: GeoFix[] = [];
  for (const node of Array.from(doc.getElementsByTagNameNS('*', 'trkpt'))) {
    const lat = num(node.getAttribute('lat'));
    const lon = num(node.getAttribute('lon'));
    if (lat === null || lon === null) continue;
    const time = node.getElementsByTagNameNS('*', 'time')[0]?.textContent;
    const parsed = time ? Date.parse(time) : Number.NaN;
    const previous = points.at(-1);
    points.push({
      t: Number.isNaN(parsed) ? (previous ? previous.t + 1000 : 0) : parsed,
      lat,
      lon,
      altM: num(node.getElementsByTagNameNS('*', 'ele')[0]?.textContent),
      // GPX 沒有精度與速度（shared/import-mapping.md）；重播時假設精度 5 m，速度由前後點推算
      hAccM: 5,
      vAccM: null,
      speedMps: null,
    });
  }
  return points;
}

// GPX 重播（開發與 Demo 用，#82）：第一點對到開始重播的時間，之後的 t 保持原檔間隔；
// 實際送出的間隔是原檔間隔 ÷ speed，所以加速時 t 會跑在 Date.now() 前面
export function gpxReplaySource(text: string, speed = 1): LocationSource {
  const points = parseGpx(text);
  return {
    watch(onFix, onError) {
      if (points.length === 0) {
        onError('unavailable');
        return () => undefined;
      }
      const offset = Date.now() - points[0].t;
      let index = 0;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const sendNext = () => {
        const point = points[index];
        onFix({ ...point, t: point.t + offset });
        index += 1;
        if (index >= points.length) return;
        timer = setTimeout(sendNext, (points[index].t - point.t) / speed);
      };
      sendNext();
      return () => clearTimeout(timer);
    },
  };
}
