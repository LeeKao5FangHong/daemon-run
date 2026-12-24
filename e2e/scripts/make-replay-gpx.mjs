// 產生 E2E 用的 GPX 重播檔（#87）。用法：node e2e/scripts/make-replay-gpx.mjs src/features/record/geo/replay
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const outDir = process.argv[2];
const START = Date.parse('2026-01-01T00:00:00Z');
// 起點同 sample-run（大安森林公園一帶的公開步道，不是任何人的住家）
const LAT0 = 25.03;
const LON0 = 121.5379743;
const M_PER_DEG_LAT = 111_320;

// segments：{ sec, stepSec, mps, gap? }；往北直線前進，高度固定 12 m
function build(name, segments) {
  const points = [];
  let t = 0;
  let northM = 0;
  points.push({ t, northM });
  for (const { sec, stepSec, mps, gap } of segments) {
    if (gap) {
      // 這段沒有定位點，位置照速度往前
      t += sec;
      northM += mps * sec;
      points.push({ t, northM });
      continue;
    }
    for (let elapsed = stepSec; elapsed <= sec; elapsed += stepSec) {
      t += stepSec;
      northM += mps * stepSec;
      points.push({ t, northM });
    }
  }
  const rows = points.map(({ t: sec, northM: m }) => {
    const lat = (LAT0 + m / M_PER_DEG_LAT).toFixed(7);
    const lon = LON0.toFixed(7);
    const time = new Date(START + sec * 1000).toISOString().replace('.000Z', 'Z');
    return `    <trkpt lat="${lat}" lon="${lon}"><ele>12.0</ele><time>${time}</time></trkpt>`;
  });
  const gpx = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="daemon-run replay" xmlns="http://www.topografix.com/GPX/1/1">',
    `  <trk><name>${name}</name><trkseg>`,
    ...rows,
    '  </trkseg></trk>',
    '</gpx>',
    '',
  ].join('\n');
  writeFileSync(join(outDir, `${name}.gpx`), gpx);
  process.stdout.write(`${name}: ${points.length} points, ${(gpx.length / 1024).toFixed(1)} KB\n`);
}

const RUN_MPS = 10 / 3.6;

// 跑 12 分鐘後原地停 61 分鐘：閒置 30 分鐘詢問、60 分鐘自動結束且移動時間滿 10 分鐘會上傳（AC-REC-08、16）
build('run-then-idle', [
  { sec: 12 * 60, stepSec: 5, mps: RUN_MPS },
  { sec: 61 * 60, stepSec: 10, mps: 0 },
]);

// 跑 3 分鐘、40 秒沒有定位點、再跑 2 分鐘：紀錄中畫面提示訊號中斷後恢復（FR-REC-11）
build('signal-gap', [
  { sec: 3 * 60, stepSec: 5, mps: RUN_MPS },
  { sec: 40, mps: RUN_MPS, gap: true },
  { sec: 2 * 60, stepSec: 5, mps: RUN_MPS },
]);

// 跑 6 分鐘、時速 80 km/h 1 分鐘、再跑 6 分鐘：超過跑步上限的那段不計（FR-REC-05）
build('over-speed', [
  { sec: 6 * 60, stepSec: 5, mps: RUN_MPS },
  { sec: 60, stepSec: 5, mps: 80 / 3.6 },
  { sec: 6 * 60, stepSec: 5, mps: RUN_MPS },
]);
