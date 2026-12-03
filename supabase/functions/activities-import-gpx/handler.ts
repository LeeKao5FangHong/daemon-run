// 匯入 GPX（FR-REC-02、FR-REC-03、FR-REC-04、NFR-REC-03）。
// 請求：multipart/form-data，欄位 file（GPX 檔）、type（活動類型）、confirmDuplicate（"true" 表示已確認可能重複）
// 回應：{ activityId, version, kcal, brokenRecords, badges }
import { activityTypeSchema } from '../../../src/types/enums.ts';
import { getComputeContext, getProfile } from '../_shared/activityStore.ts';
import { saveNewActivity, type CreatedActivity } from '../_shared/createActivity.ts';
import { EndpointError } from '../_shared/errors.ts';
import { MAX_GPX_BYTES, parseGpx, summarizeTrack } from '../_shared/gpx.ts';
import type { RequestContext } from '../_shared/http.ts';
import { localDateOf } from '../_shared/time.ts';

/** multipart 的欄位與邊界字串另外佔用的空間 */
const MULTIPART_OVERHEAD_BYTES = 64 * 1024;

async function readForm(request: Request): Promise<FormData> {
  const length = Number(request.headers.get('Content-Length') ?? 0);
  if (length > MAX_GPX_BYTES + MULTIPART_OVERHEAD_BYTES) throw new EndpointError('file_too_large');
  try {
    return await request.formData();
  } catch {
    throw new EndpointError('invalid_request');
  }
}

export async function importGpxActivity({
  admin,
  userId,
  request,
}: RequestContext): Promise<CreatedActivity> {
  const form = await readForm(request);
  const file = form.get('file');
  const type = activityTypeSchema.parse(form.get('type'));
  if (!(file instanceof Blob)) throw new EndpointError('invalid_request');
  if (file.size > MAX_GPX_BYTES) throw new EndpointError('file_too_large');
  const name = file instanceof File ? file.name : '';
  if (name !== '' && !/\.gpx$/i.test(name)) throw new EndpointError('invalid_file_type');

  const track = parseGpx(await file.text());
  const profile = await getProfile(admin, userId);
  const localDate = localDateOf(track.t[0], profile.timezone);
  const { paramSet } = await getComputeContext(admin, userId, localDate);
  const summary = summarizeTrack(track, paramSet.params.idleSpeedKmh);
  if (summary.elapsedSec < paramSet.params.minDurationSec) {
    throw new EndpointError('duration_too_short');
  }

  // FR-REC-03：與既有、未刪除的紀錄時間重疊時，先提示可能重複
  if (form.get('confirmDuplicate') !== 'true') {
    const { count, error } = await admin
      .from('activities')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .is('deleted_at', null)
      .lt('started_at', new Date(summary.endedAt).toISOString())
      .gt('ended_at', new Date(summary.startedAt).toISOString());
    if (error) throw error;
    if ((count ?? 0) > 0) throw new EndpointError('possible_duplicate');
  }

  return saveNewActivity(
    admin,
    userId,
    {
      id: crypto.randomUUID(),
      expectedVersion: null,
      type,
      source: 'gpx',
      ...summary,
      rawStartedAt: summary.startedAt,
      rawEndedAt: summary.endedAt,
      timezone: profile.timezone,
      localDate,
      hasTrack: true,
      note: null,
      hidden: false,
      deletedAt: null,
      editedAt: null,
    },
    track,
  );
}
