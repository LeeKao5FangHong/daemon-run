-- 163-ascent-filter：ParamSet 2026-12-19.1，同 2026-12-10.1，另加爬升門檻（FR-REC-25）。
-- 高度相對參考高度變化滿門檻才計入爬升、下降，濾掉 GPS 高度雜訊。
-- ascentStepM 用於 GPS 即時紀錄（10 m）；gpxAscentStepM 用於 GPX 匯入（2 m，GPX 高度多由氣壓計量測，雜訊較小）。
-- 沒有這兩個鍵的舊版本門檻視為 0（逐點加總），依舊版本重算的結果不變（NFR-REC-02）。
-- seed.sql 也有同一筆，on conflict 不重複。

insert into internal.param_sets (version, params)
select '2026-12-19.1', p.params || '{"ascentStepM": 10, "gpxAscentStepM": 2}'::jsonb
from internal.param_sets p
where p.version = '2026-12-10.1'
on conflict (version) do nothing;
