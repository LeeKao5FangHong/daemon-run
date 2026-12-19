-- ParamSet 初版（FR-KCAL-06）
-- 來源：02-activity/calories.md 的 MET 表、02-activity/effort.md 的強度係數表、
-- 02-activity/README.md「參數」段。數值皆為規格的暫定值。
-- 速度區間含下限、不含上限（FR-KCAL-02）；maxKmh 為 null 表示沒有上限。

insert into internal.param_sets (version, params)
values (
  '2026-12-03.1',
  $json$
  {
    "segmentSec": 60,
    "minDurationSec": 600,
    "speedBands": {
      "walk": [
        { "minKmh": 0, "maxKmh": 5, "met": 3.0, "coef": 1.0 },
        { "minKmh": 5, "maxKmh": null, "met": 4.3, "coef": 1.3 }
      ],
      "run": [
        { "minKmh": 0, "maxKmh": 9, "met": 8.0, "coef": 2.0 },
        { "minKmh": 9, "maxKmh": 12, "met": 9.8, "coef": 2.6 },
        { "minKmh": 12, "maxKmh": null, "met": 11.5, "coef": 3.0 }
      ],
      "ride": [
        { "minKmh": 0, "maxKmh": 16, "met": 4.0, "coef": 1.1 },
        { "minKmh": 16, "maxKmh": 22, "met": 6.8, "coef": 1.9 },
        { "minKmh": 22, "maxKmh": null, "met": 10.0, "coef": 2.6 }
      ]
    },
    "ascentBonus": { "perAscentM": 10, "effort": 1 },
    "dailySoftCap": { "threshold": 150, "overflowFactor": 0.5 },
    "overSpeedKmh": { "walk": 9, "run": 25, "ride": 60 },
    "idleSpeedKmh": 1.5,
    "idlePromptSec": 1800,
    "idleAutoEndSec": 3600
  }
  $json$::jsonb
)
on conflict (version) do nothing;

-- 第二版：加上 GPS 訊號中斷門檻（FR-REC-18）。migration 20261211010000 也會寫入同一筆
insert into internal.param_sets (version, params)
values (
  '2026-12-10.1',
  $json$
  {
    "segmentSec": 60,
    "minDurationSec": 600,
    "speedBands": {
      "walk": [
        { "minKmh": 0, "maxKmh": 5, "met": 3.0, "coef": 1.0 },
        { "minKmh": 5, "maxKmh": null, "met": 4.3, "coef": 1.3 }
      ],
      "run": [
        { "minKmh": 0, "maxKmh": 9, "met": 8.0, "coef": 2.0 },
        { "minKmh": 9, "maxKmh": 12, "met": 9.8, "coef": 2.6 },
        { "minKmh": 12, "maxKmh": null, "met": 11.5, "coef": 3.0 }
      ],
      "ride": [
        { "minKmh": 0, "maxKmh": 16, "met": 4.0, "coef": 1.1 },
        { "minKmh": 16, "maxKmh": 22, "met": 6.8, "coef": 1.9 },
        { "minKmh": 22, "maxKmh": null, "met": 10.0, "coef": 2.6 }
      ]
    },
    "ascentBonus": { "perAscentM": 10, "effort": 1 },
    "dailySoftCap": { "threshold": 150, "overflowFactor": 0.5 },
    "overSpeedKmh": { "walk": 9, "run": 25, "ride": 60 },
    "idleSpeedKmh": 1.5,
    "idlePromptSec": 1800,
    "idleAutoEndSec": 3600,
    "signalLost": { "gapSec": 30, "hAccM": 50 }
  }
  $json$::jsonb
)
on conflict (version) do nothing;

-- 第三版：加上爬升門檻（FR-REC-25）。migration 20261219010000 也會寫入同一筆
insert into internal.param_sets (version, params)
select '2026-12-19.1', p.params || '{"ascentStepM": 10, "gpxAscentStepM": 2}'::jsonb
from internal.param_sets p
where p.version = '2026-12-10.1'
on conflict (version) do nothing;
