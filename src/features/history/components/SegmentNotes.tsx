import { formatDuration } from '@/lib/formatActivity';
import { zhTW } from '@/locales/zh-TW';

import type { ActivityDetail, SegmentStatus } from '../types';

type SegmentNotesProps = {
  activity: ActivityDetail;
};

// 未計入與 GPS 訊號中斷的區段（FR-DTL-03、FR-REC-18）：灰色底並寫出原因，不只靠顏色分辨（NFR-COM-06）；全部計入時不顯示
export function SegmentNotes({ activity }: SegmentNotesProps) {
  const skipped = activity.segments
    .filter((segment) => segment.status !== 'counted')
    .toSorted((a, b) => a.idx - b.idx);
  if (skipped.length === 0) return null;

  const text = zhTW.detail.segments;
  const offset = (at: number) => formatDuration((at - activity.startedAt) / 1000);
  // 時間相接、原因相同的區段併成一列
  const rows: typeof skipped = [];
  for (const segment of skipped) {
    const last = rows.at(-1);
    if (last && last.status === segment.status && last.endAt === segment.startAt) {
      rows[rows.length - 1] = { ...last, endAt: segment.endAt };
    } else rows.push(segment);
  }
  const totalSec = skipped.reduce((sum, { startAt, endAt }) => sum + (endAt - startAt) / 1000, 0);
  const reasonOf = (status: SegmentStatus) => {
    if (status === 'over_speed') return text.overSpeed(zhTW.activityType[activity.type]);
    if (status === 'signal_lost') return text.signalLost;
    return text.idle;
  };

  return (
    <section aria-labelledby="segment-notes-title" className="w-full">
      <details>
        <summary className="cursor-pointer py-2 text-body">
          <h2 id="segment-notes-title" className="inline">
            {text.title}
          </h2>
          <span className="pl-2 text-small text-muted">{text.total(formatDuration(totalSec))}</span>
        </summary>
        <ul className="grid gap-2 pt-2 wide:grid-cols-2">
          {rows.map((segment) => (
            <li
              key={segment.idx}
              className="rounded-md border-2 border-disabled-line bg-disabled-soft px-3 py-2 text-body text-muted"
            >
              <span className="block text-small">
                {offset(segment.startAt)}–{offset(segment.endAt)}
              </span>
              {reasonOf(segment.status)}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
