import { formatKcal, formatMinutes, formatSpeedBand } from '@/lib/formatActivity';
import { zhTW } from '@/locales/zh-TW';

import type { ActivityDetail } from '../types';

type KcalBreakdownTableProps = {
  activity: ActivityDetail;
};

function bandText(minKmh: number | null, maxKmh: number | null) {
  const band = formatSpeedBand(minKmh, maxKmh);
  const text = zhTW.detail.breakdown;
  if (band.kind === 'below') return text.below(band.maxKmh);
  if (band.kind === 'above') return text.above(band.minKmh);
  return text.between(band.minKmh, band.maxKmh);
}

const CELL = 'px-2 py-2 text-right';

// 熱量明細（FR-DTL-02）：小計與合計都取自 API，前端只四捨五入顯示（NFR-KCAL-01、02）
export function KcalBreakdownTable({ activity }: KcalBreakdownTableProps) {
  const text = zhTW.detail.breakdown;

  return (
    <section className="w-full">
      <h2 id="kcal-breakdown-title" className="pb-2 text-body">
        {text.title}
      </h2>
      {/* 圓角與外框放在外層，表格邊框不會切到圓角 */}
      <div className="overflow-hidden rounded-card border-2 border-primary bg-surface py-2 shadow-card">
        <table aria-labelledby="kcal-breakdown-title" className="w-full text-body">
          <thead className="text-small text-muted">
            <tr>
              <th scope="col" className="px-2 py-2 text-left font-normal">
                {text.band}
              </th>
              <th scope="col" className={`${CELL} font-normal`}>
                {text.minutes}
              </th>
              <th scope="col" className={`${CELL} font-normal`}>
                {text.met}
              </th>
              <th scope="col" className={`${CELL} font-normal`}>
                {text.kcal}
              </th>
            </tr>
          </thead>
          <tbody>
            {activity.kcalBreakdown.map((row) => (
              <tr key={`${row.minKmh}-${row.maxKmh}`} className="border-t border-line">
                <th scope="row" className="px-2 py-2 text-left font-normal">
                  {bandText(row.minKmh, row.maxKmh)}
                </th>
                <td className={CELL}>{formatMinutes(row.durationSec)}</td>
                <td className={CELL}>{row.met}</td>
                <td className={CELL}>{formatKcal(row.kcal)}</td>
              </tr>
            ))}
            <tr className="border-t border-line">
              <th scope="row" colSpan={3} className="px-2 py-2 text-left font-normal">
                {text.weight}
              </th>
              <td className={CELL}>{`${activity.weightKg} ${zhTW.unit.kg}`}</td>
            </tr>
            <tr className="border-t-2 border-primary font-bold">
              <th scope="row" colSpan={3} className="px-2 py-2 text-left">
                {text.total}
              </th>
              <td className={CELL}>{formatKcal(activity.kcal)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
