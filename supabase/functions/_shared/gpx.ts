// GPX 解析（FR-REC-02、NFR-REC-03）。不用 XML 套件：只掃描 <trkpt>，遇到 DOCTYPE 或 ENTITY 宣告
// 直接拒絕，所以不會解析外部實體。規格只要求軌跡點的位置、高度與時間。
import type { TrackPoints } from './compute.ts';
import { createElevationAccumulator } from './elevation.ts';
import { EndpointError } from './errors.ts';

/** FR-REC-02：GPX 最大 20 MB */
export const MAX_GPX_BYTES = 20 * 1024 * 1024;

const TRKPT = /<trkpt\b([^>]*?)(?:\/>|>([\s\S]*?)<\/trkpt>)/g;
const attr = (attrs: string, name: string) =>
  new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`).exec(attrs)?.[1];
const child = (body: string, name: string) =>
  new RegExp(`<${name}>\\s*([^<]*?)\\s*</${name}>`).exec(body)?.[1];

/** 兩點的大圓距離（公尺） */
export function haversineM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLon = (lon2 - lon1) * toRad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(a));
}

/** 解析 GPX 文字為欄式軌跡（依時間排序）；不是 XML 時回傳 invalid_file_type，毀損或不安全時回傳 invalid_gpx */
export function parseGpx(text: string): TrackPoints {
  const content = text.replace(/^﻿/, '').trimStart();
  if (!content.startsWith('<')) throw new EndpointError('invalid_file_type');
  // NFR-REC-03：拒絕 DOCTYPE 與實體宣告，避免外部實體參照
  if (/<!DOCTYPE|<!ENTITY/i.test(content)) throw new EndpointError('invalid_gpx');
  if (!/<gpx\b/.test(content) || !/<\/gpx>\s*$/.test(content))
    throw new EndpointError('invalid_gpx');

  const points: { t: number; lat: number; lon: number; alt: number | null }[] = [];
  for (const match of content.matchAll(TRKPT)) {
    const lat = Number(attr(match[1], 'lat'));
    const lon = Number(attr(match[1], 'lon'));
    const time = Date.parse(child(match[2] ?? '', 'time') ?? '');
    const ele = child(match[2] ?? '', 'ele');
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      Math.abs(lat) > 90 ||
      Math.abs(lon) > 180
    ) {
      throw new EndpointError('invalid_gpx');
    }
    // 沒有時間的點無法計算時長，略過
    if (Number.isNaN(time)) continue;
    points.push({ t: time, lat, lon, alt: ele === undefined || ele === '' ? null : Number(ele) });
  }
  if (points.length < 2) throw new EndpointError('invalid_gpx');
  points.sort((a, b) => a.t - b.t);

  const track: TrackPoints = {
    t: [],
    lat: [],
    lon: [],
    altM: [],
    hAccM: [],
    vAccM: [],
    speedMps: [],
  };
  points.forEach((point, i) => {
    const previous = points[i - 1];
    const seconds = previous ? (point.t - previous.t) / 1000 : 0;
    track.t.push(point.t);
    track.lat.push(point.lat);
    track.lon.push(point.lon);
    track.altM.push(point.alt !== null && Number.isFinite(point.alt) ? point.alt : null);
    track.hAccM.push(null);
    track.vAccM.push(null);
    track.speedMps.push(
      previous && seconds > 0
        ? Math.round(
            (haversineM(previous.lat, previous.lon, point.lat, point.lon) / seconds) * 1000,
          ) / 1000
        : null,
    );
  });
  return track;
}

export interface TrackSummary {
  startedAt: number;
  endedAt: number;
  elapsedSec: number;
  movingSec: number;
  distanceM: number;
  ascentM: number;
  descentM: number;
  avgSpeedMps: number;
  maxSpeedMps: number;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

/**
 * 由軌跡算出紀錄的時間與距離欄位；速度低於 idleSpeedKmh 的間隔不計入移動時間。
 * 爬升、下降依 ascentStepM 門檻濾波（FR-REC-25，GPX 匯入用 ParamSet 的 gpxAscentStepM）；
 * GPX 沒有暫停與中斷偵測，全程連續累計。
 */
export function summarizeTrack(
  track: TrackPoints,
  idleSpeedKmh: number,
  ascentStepM: number,
): TrackSummary {
  let distanceM = 0;
  let movingSec = 0;
  const elevation = createElevationAccumulator(ascentStepM);
  elevation.add(track.altM[0] ?? null);
  let maxSpeedMps = 0;
  for (let i = 1; i < track.t.length; i += 1) {
    const step = haversineM(track.lat[i - 1], track.lon[i - 1], track.lat[i], track.lon[i]);
    const seconds = (track.t[i] - track.t[i - 1]) / 1000;
    distanceM += step;
    if (seconds > 0 && (step / seconds) * 3.6 >= idleSpeedKmh) movingSec += seconds;
    maxSpeedMps = Math.max(maxSpeedMps, track.speedMps[i] ?? 0);
    elevation.add(track.altM[i]);
  }
  const startedAt = track.t[0];
  const endedAt = track.t[track.t.length - 1];
  return {
    startedAt,
    endedAt,
    elapsedSec: Math.round((endedAt - startedAt) / 1000),
    movingSec: Math.round(movingSec),
    distanceM: round1(distanceM),
    ascentM: round1(elevation.ascentM),
    descentM: round1(elevation.descentM),
    avgSpeedMps: movingSec > 0 ? Math.round((distanceM / movingSec) * 1000) / 1000 : 0,
    maxSpeedMps,
  };
}

/** 產生 GPX 文字，給測試與量測用 */
export function buildGpx(
  points: { lat: number; lon: number; ele: number | null; time: number }[],
): string {
  const body = points
    .map(
      (p) =>
        `<trkpt lat="${p.lat.toFixed(7)}" lon="${p.lon.toFixed(7)}">` +
        (p.ele === null ? '' : `<ele>${p.ele}</ele>`) +
        `<time>${new Date(p.time).toISOString()}</time></trkpt>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="daemon-run"><trk><trkseg>\n${body}\n</trkseg></trk></gpx>\n`;
}
