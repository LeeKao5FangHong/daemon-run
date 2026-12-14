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
  const reasonOf = (status: SegmentStatus) => {
    if (status === 'over_speed') return text.overSpeed(zhTW.activityType[activity.type]);
    if (status === 'signal_lost') return text.signalLost;
    return text.idle;
  };

  return (
    <section aria-labelledby="segment-notes-title" className="w-full">
      <h2 id="segment-notes-title" className="pb-2 text-body">
        {text.title}
      </h2>
      <ul className="flex flex-col gap-2">
        {skipped.map((segment) => (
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
    </section>
  );
}
