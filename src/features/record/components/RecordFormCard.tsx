import { useEffect, useId, useRef, useState } from 'react';

import { FieldError } from '@/components/FieldError';
import { ActivityIcon } from '@/components/ActivityIcon';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { ArrowDownIcon } from '@/components/icons/ArrowDownIcon';
import { ChevronDownIcon } from '@/components/icons/ChevronDownIcon';
import { SelectField } from '@/components/SelectField';
import type { ActivityDetail, Mood, NewActivity } from '@/features/history';
import { formatDate, formatPace, formatSpeedKmh } from '@/lib/formatActivity';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';
import type { ActivityType } from '@/types/activity';
import { MAX_NOTE_LENGTH, MIN_DURATION_SEC } from '@/types/api/activities';

import { defaultTitle as periodTitle } from '@/lib/defaultTitle';
import { isMoreOptionsAutoOpen } from '@/lib/recordPrefs';
import { floorToMinute, toParts, DAY_MS } from '@/lib/taipeiTime';
import {
  ImportError,
  parseActivityFile,
  type ImportedActivity,
  type ImportErrorReason,
  type ImportSource,
} from '../parseActivityFile';
import { mergeTagNames, parseTagNames } from '../tagNames';
import { DateTimeField } from './DateTimeField';
import { DetailField, INPUT_CLASS, PILL_CLASS } from './DetailField';
import { MoodPicker } from './MoodPicker';
import { SourceFileButton } from './SourceFileButton';
import { TagField } from './TagField';
import { TypeSwitch } from './TypeSwitch';

const EMPTY = zhTW.stat.empty;

function formatDateTime(at: number): string {
  const { hour, minute } = toParts(at);
  return `${formatDate(at)} ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

// 四捨五入到小數點後二位；用科學記號避免 1.005 這類浮點誤差。沒有數字就回空字串
function roundKm(text: string): string {
  if (text === '' || text === '.' || Number.isNaN(Number(text))) return '';
  return Number(`${Math.round(Number(`${text}e2`))}e-2`).toFixed(2);
}

const SOURCE_KEYS = ['manual', 'healthkit', 'gpx', 'fit'] as const;
const SOURCE_OPTIONS = SOURCE_KEYS.map((key) => ({ value: key, label: zhTW.detail.source[key] }));

// 時:分:秒
function formatDuration(totalSec: number): string {
  return [Math.floor(totalSec / 3600), Math.floor(totalSec / 60) % 60, totalSec % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}

// 左右各一條線、中間文字的分區標示
function SectionDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 text-small text-primary md:col-span-2">
      <span aria-hidden="true" className="h-px flex-1 bg-primary/30" />
      <span className="text-center font-bold text-primary/30">{label}</span>
      <span aria-hidden="true" className="h-px flex-1 bg-primary/30" />
    </div>
  );
}

type RecordFormCardProps = {
  // 有值代表編輯這筆紀錄，沒有則是建立
  activity?: ActivityDetail;
  // 建立時的預填值（計時頁帶過來的）
  initial?: { type: ActivityType; startedAt: number; endedAt: number };
  // GPS 紀錄結束後帶來的量測值：有值時時間、距離、爬升都不能改
  measured?: { durationSec: number; distanceM: number; ascentM: number | null };
  // 建立時是「取消」，編輯時是「復原」
  onCancel: () => void;
  // 在確認提示窗按下確認
  onSubmit: (values: NewActivity) => void;
  isSaving: boolean;
  hasError: boolean;
  // 有值代表紀錄已在別處被改過（NFR-EDIT-02）
  onReload?: () => void;
  // 後端回傳的錯誤代碼；GPX 匯入依它顯示重複提示與檔案錯誤（FR-REC-03）
  errorCode?: string;
  // 表單內容和開啟時不一樣（建立：使用者輸入的內容，預填值不算；編輯：改過的欄位），離開前據此詢問
  onDirtyChange?: (isDirty: boolean) => void;
  // 確認視窗開啟或關閉時清掉上一次送出的錯誤，否則下次打開還顯示「失敗」
  onDismissError?: () => void;
};

// 超過這個大小的 GPX 匯入要等比較久（FR-REC-24；#21 實測 16 MB 約 29 秒、20 MB 約 31 秒）
const LARGE_FILE_BYTES = 15 * 1024 * 1024;
const IMPORT_FAILED: Record<string, string> = zhTW.record.importFailed;

// 建立與編輯紀錄的表單（Penpot「建立」「建立-更多資訊」）：米白圓角卡片、白色膠囊欄位。
// 建立時時間預設結束＝現在、開始＝昨天同一時間，最晚只能選到開啟表單的當下。
// 按「建立」或「儲存」會先跳出確認提示窗（Penpot「49_Save_Confirm」）
export function RecordFormCard({
  activity,
  initial,
  measured,
  onCancel,
  onSubmit,
  isSaving,
  hasError,
  onReload,
  errorCode,
  onDirtyChange,
  onDismissError,
}: RecordFormCardProps) {
  const isEdit = activity !== undefined;
  // GPS 與匯入紀錄的時間、距離由軌跡計算，不能改（FR-EDIT-02）
  const isLocked = isEdit && activity.source !== 'manual';
  // 計時帶入的時間是實際量到的，和資料來源一起鎖住
  const isTimed = !isEdit && initial !== undefined;
  const initialKm =
    activity === undefined || activity.distanceM === null
      ? ''
      : roundKm(String(activity.distanceM / 1000));
  const fields = zhTW.record.fields;
  const id = useId();
  const [now] = useState(() => floorToMinute(Date.now()));
  // 開啟時的預設值，用來判斷使用者有沒有動過
  const defaultType: ActivityType = activity?.type ?? initial?.type ?? 'walk';
  const defaultStartedAt = activity?.startedAt ?? initial?.startedAt ?? now - DAY_MS;
  const defaultEndedAt = activity?.endedAt ?? initial?.endedAt ?? now;
  const [title, setTitle] = useState(activity?.title ?? '');
  const [type, setType] = useState<ActivityType>(defaultType);
  const [manualStartedAt, setStartedAt] = useState(defaultStartedAt);
  const [manualEndedAt, setEndedAt] = useState(defaultEndedAt);
  const [manualKm, setDistanceKm] = useState(initialKm);
  const initialAscent =
    activity === undefined || activity.ascentM === null ? '' : String(Math.round(activity.ascentM));
  const [ascent, setAscent] = useState(initialAscent);
  const [source, setSource] = useState<(typeof SOURCE_KEYS)[number]>('manual');
  // 建立紀錄時依個人偏好自動展開；編修既有紀錄維持收合
  const [isMoreOpen, setIsMoreOpen] = useState(() => !isEdit && isMoreOptionsAutoOpen());
  const [note, setNote] = useState(activity?.note ?? '');
  const [tagNames, setTagNames] = useState(activity?.tagNames ?? []);
  const [tagDraft, setTagDraft] = useState('');
  const [mood, setMood] = useState<Mood | null>(activity?.mood ?? null);
  const [isConfirming, setIsConfirming] = useState(false);
  function openConfirm() {
    onDismissError?.();
    setIsConfirming(true);
  }
  function closeConfirm() {
    onDismissError?.();
    setIsConfirming(false);
  }
  // 從檔案讀到的時間與距離：有值時蓋過手動欄位並鎖住，換回手動輸入時原本填的還在
  const [imported, setImported] = useState<ImportedActivity | null>(null);
  const [importError, setImportError] = useState<ImportErrorReason | null>(null);
  // GPX 匯入要上傳原檔，後端自己解析軌跡
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  // 讀檔期間又換了檔案或來源時，丟掉舊的結果
  const latestImport = useRef(0);
  const isDirty =
    title.trim() !== (activity?.title ?? '').trim() ||
    type !== defaultType ||
    manualStartedAt !== defaultStartedAt ||
    manualEndedAt !== defaultEndedAt ||
    manualKm !== initialKm ||
    ascent !== initialAscent ||
    note.trim() !== (activity?.note ?? '').trim() ||
    tagNames.join('\n') !== (activity?.tagNames ?? []).join('\n') ||
    tagDraft.trim() !== '' ||
    mood !== (activity?.mood ?? null) ||
    source !== 'manual' ||
    sourceFile !== null;
  useEffect(() => onDirtyChange?.(isDirty), [isDirty, onDirtyChange]);
  const startedAt = imported?.startedAt ?? manualStartedAt;
  const endedAt = imported?.endedAt ?? manualEndedAt;
  const trackM = measured?.distanceM ?? imported?.distanceM;
  const distanceKm = trackM === undefined ? manualKm : roundKm(String(trackM / 1000));
  // 時間是量到的（計時或匯入）：唯讀顯示
  const isMeasured = isTimed || imported !== null;
  const needsFile = !isEdit && !isTimed && source !== 'manual' && imported === null;

  function clearImport() {
    latestImport.current += 1;
    setSourceFile(null);
    setImported(null);
    setImportError(null);
  }

  async function importFile(file: File, from: ImportSource) {
    clearImport();
    const request = latestImport.current;
    try {
      const result = await parseActivityFile(file, from);
      if (request !== latestImport.current) return;
      setSourceFile(file);
      // 表單以分鐘為單位
      setImported({
        ...result,
        startedAt: floorToMinute(result.startedAt),
        endedAt: floorToMinute(result.endedAt),
      });
    } catch (error) {
      if (request !== latestImport.current) return;
      setImportError(error instanceof ImportError ? error.reason : 'broken');
    }
  }

  // GPS 紀錄的時長扣掉暫停，不是結束減開始
  const durationSec = measured?.durationSec ?? (endedAt - startedAt) / 1000;
  // 計算一律用四捨五入後的距離，輸入中還沒離開欄位時也一致
  // 編輯時沒動到距離就沿用原本的值，不因顯示到小數二位而改變
  const distanceM =
    activity && distanceKm === initialKm
      ? (activity.distanceM ?? 0)
      : Number(roundKm(distanceKm) || 0) * 1000;
  const hasPace = durationSec > 0 && distanceM > 0;
  const avgSpeedMps = hasPace ? distanceM / durationSec : null;
  // 建立時標題沒填就用「開始日期-運動類型」；編輯時標題必填（FR-EDIT-11）
  const defaultTitle = isEdit
    ? periodTitle(type, startedAt)
    : `${formatDate(startedAt)}-${zhTW.activityType[type]}`;
  const isUntitled = title.trim() === '';
  const isTitleMissing = isEdit && isUntitled;
  // 手動紀錄至少 10 分鐘，建立與編輯都擋（FR-REC-04、FR-EDIT-04）
  // 計時帶入的紀錄不到 1 分鐘時，開始與結束同一分鐘，也算未滿 10 分鐘
  // 10 分鐘下限只用在手動紀錄，匯入的不擋
  const isTooShort =
    !isLocked &&
    !measured &&
    !imported &&
    (durationSec > 0 || (initial !== undefined && durationSec === 0)) &&
    durationSec < MIN_DURATION_SEC;
  const endError = isTooShort
    ? isEdit
      ? zhTW.record.tooShort
      : zhTW.record.tooShortCreate
    : endedAt <= startedAt
      ? zhTW.record.endBeforeStart
      : undefined;
  const keepsNoDistance = isEdit && activity.distanceM === null && distanceKm === '';
  const canSubmit =
    !isTitleMissing &&
    !needsFile &&
    (isLocked ||
      measured !== undefined ||
      ((distanceM > 0 || keepsNoDistance) && durationSec > 0 && !isTooShort));
  // 沒動到爬升就沿用原本的值
  const ascentM =
    activity && ascent === initialAscent ? activity.ascentM : ascent === '' ? null : Number(ascent);
  // 影響熱量的欄位沒改時顯示原本的熱量，改了要等儲存後重算
  const isKcalKnown =
    isEdit &&
    type === activity.type &&
    startedAt === activity.startedAt &&
    endedAt === activity.endedAt;
  const submitLabel = isEdit ? zhTW.record.save : zhTW.record.create;
  const isDuplicate = errorCode === 'possible_duplicate';
  const importFailure = errorCode ? IMPORT_FAILED[errorCode] : undefined;
  // 一般的失敗（網路、伺服器）：關掉確認視窗，用小提示告知；重複、匯入失敗、衝突有自己的處理，留在視窗裡
  const isPlainFailure = hasError && !isDuplicate && !importFailure && !onReload;
  if (isPlainFailure && isConfirming) setIsConfirming(false);
  useEffect(() => {
    if (!isPlainFailure) return;
    showToast(isEdit ? zhTW.record.saveError : zhTW.record.createError, 'error');
    // 清掉錯誤，下次再按「建立」或「儲存」才不會還帶著舊的失敗
    onDismissError?.();
    // 只在失敗發生的當下處理一次
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlainFailure]);
  const isImporting = isSaving && sourceFile !== null;
  const isLargeUpload = isImporting && sourceFile.size > LARGE_FILE_BYTES;
  // 收起時，有輸入內容的選項仍然顯示，只收起沒輸入的
  const showNote = isMoreOpen || note.trim() !== '';
  const showTags = isMoreOpen || tagNames.length > 0 || tagDraft.trim() !== '';
  const showMood = isMoreOpen || mood !== null;
  const isRide = type === 'ride';
  const paceText = isRide ? formatSpeedKmh(avgSpeedMps) : formatPace(avgSpeedMps);

  // 寬螢幕（768 px 以上）分左右兩欄，欄位依序左、右排列
  return (
    <section className="flex flex-col gap-4 rounded-card bg-cream px-3 py-5 md:grid md:grid-cols-2 md:items-start md:gap-x-6 md:px-6 lg:bg-transparent lg:p-0 print:bg-transparent print:p-0">
      <DetailField label={fields.title} htmlFor={`${id}-title`}>
        <input
          id={`${id}-title`}
          type="text"
          placeholder={defaultTitle}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          aria-invalid={isTitleMissing}
          aria-describedby={isTitleMissing ? `${id}-title-error` : undefined}
          className={INPUT_CLASS}
        />
        {isTitleMissing && (
          <FieldError
            id={`${id}-title-error`}
            role="alert"
            message={zhTW.record.titleRequired}
            className=""
          />
        )}
      </DetailField>

      {/* 計時帶入的運動類型是開始運動前選的，不能改 */}
      {isTimed ? (
        <DetailField label={fields.type}>
          <p className={PILL_CLASS}>
            <ActivityIcon type={type} />
            <span className="ml-1">{zhTW.activityType[type]}</span>
          </p>
        </DetailField>
      ) : (
        <TypeSwitch value={type} onChange={setType} />
      )}

      {/* 開始與結束之間的箭頭：單欄時朝下，高度在開始與結束兩個輸入框的正中間、不另外佔高度
          （開始、結束的間距與其他欄位一樣）；兩欄時朝右，放在中間 */}
      {!isLocked && (
        <>
          <div className="flex flex-col md:col-span-2 md:grid md:grid-cols-[1fr_auto_1fr] md:items-start md:gap-x-2">
            {isMeasured ? (
              <DetailField label={fields.start}>
                <p className={PILL_CLASS}>{formatDateTime(startedAt)}</p>
              </DetailField>
            ) : (
              <DateTimeField
                label={fields.start}
                value={startedAt}
                max={now}
                onChange={setStartedAt}
              />
            )}
            <div className="relative h-0 md:h-auto">
              <ArrowDownIcon
                aria-hidden="true"
                className="absolute top-3.5 left-1/2 size-4 -translate-x-1/2 text-sky opacity-80 [&_path]:stroke-4 md:static md:mt-9.5 md:size-6 md:translate-x-0 md:-rotate-90"
              />
            </div>
            <div className="mt-4 md:mt-0">
              {isMeasured ? (
                <DetailField label={fields.end}>
                  <p className={PILL_CLASS}>{formatDateTime(endedAt)}</p>
                  {endError && <FieldError role="alert" message={endError} className="" />}
                </DetailField>
              ) : (
                <DateTimeField
                  label={fields.end}
                  value={endedAt}
                  max={now}
                  onChange={setEndedAt}
                  error={endError}
                />
              )}
            </div>
          </div>

          {measured && (
            <>
              <DetailField label={fields.duration}>
                <p className={PILL_CLASS}>{formatDuration(measured.durationSec)}</p>
              </DetailField>
              <DetailField label={fields.ascent}>
                <p className={PILL_CLASS}>
                  {measured.ascentM === null ? EMPTY : Math.round(measured.ascentM)}
                </p>
              </DetailField>
            </>
          )}
          {imported || measured ? (
            <DetailField label={fields.distance}>
              <p className={PILL_CLASS}>{distanceKm}</p>
            </DetailField>
          ) : (
            <DetailField
              label={fields.distance}
              htmlFor={`${id}-distance`}
              required
              hint={zhTW.record.distanceHint}
              hintId={`${id}-distance-hint`}
            >
              <input
                id={`${id}-distance`}
                type="text"
                inputMode="decimal"
                required
                placeholder="0.00"
                aria-describedby={`${id}-distance-hint`}
                value={distanceKm}
                onChange={(event) => {
                  const next = event.target.value;
                  if (/^\d*\.?\d*$/.test(next)) setDistanceKm(next);
                }}
                // 不管輸入幾位小數，離開欄位時自動四捨五入到小數點後二位
                onBlur={() => setDistanceKm(roundKm(distanceKm))}
                className={`${INPUT_CLASS} w-40`}
              />
            </DetailField>
          )}
          {isEdit && (
            <DetailField label={fields.ascent} htmlFor={`${id}-ascent`}>
              <input
                id={`${id}-ascent`}
                type="text"
                inputMode="numeric"
                value={ascent}
                onChange={(event) => {
                  const next = event.target.value;
                  if (/^\d*$/.test(next)) setAscent(next);
                }}
                className={`${INPUT_CLASS} w-40`}
              />
            </DetailField>
          )}
        </>
      )}

      {isTimed && (
        <DetailField label={fields.source}>
          <p className={PILL_CLASS}>{zhTW.detail.source[measured ? 'web_gps' : source]}</p>
        </DetailField>
      )}
      {!isEdit && !isTimed && (
        <div data-tour="record-source" className="flex flex-col gap-2">
          <SelectField
            label={fields.source}
            options={SOURCE_OPTIONS}
            value={source}
            onChange={(value) => {
              clearImport();
              setSource(value as (typeof SOURCE_KEYS)[number]);
            }}
            compact
            className="max-w-none"
          />
          {/* 換來源就重新掛載，清掉原本選的檔案 */}
          {source !== 'manual' && (
            <SourceFileButton
              key={source}
              source={source}
              onFile={(file) => void importFile(file, source)}
              error={importError ? zhTW.record.importError[importError] : undefined}
            />
          )}
        </div>
      )}

      <button
        type="button"
        data-tour="record-more"
        aria-expanded={isMoreOpen}
        onClick={() => setIsMoreOpen((open) => !open)}
        className={`focus-ring press-bounce flex h-11 w-45 cursor-pointer items-center justify-between rounded-full border-2 border-sky px-5 text-body text-muted md:col-span-2 ${isMoreOpen ? 'bg-surface/60' : 'bg-sky/60 night:text-ink'}`}
      >
        {isMoreOpen ? zhTW.record.lessOptions : zhTW.record.moreOptions}
        <ChevronDownIcon
          aria-hidden="true"
          className={`size-5 ${isMoreOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {showNote && (
        <DetailField label={fields.note} htmlFor={`${id}-note`}>
          <input
            id={`${id}-note`}
            type="text"
            value={note}
            maxLength={MAX_NOTE_LENGTH}
            onChange={(event) => setNote(event.target.value)}
            className={INPUT_CLASS}
          />
        </DetailField>
      )}
      {showTags && (
        <DetailField label={fields.tags} htmlFor={`${id}-tags`}>
          <TagField
            id={`${id}-tags`}
            value={tagNames}
            onChange={setTagNames}
            draft={tagDraft}
            onDraftChange={setTagDraft}
          />
        </DetailField>
      )}
      {showMood && <MoodPicker value={mood} onChange={setMood} />}

      {/* 編輯時不能修改的欄位集中在分隔線下方 */}
      {isEdit && (
        <>
          <SectionDivider label={isLocked ? zhTW.record.fromTrack : zhTW.record.sourceLocked} />
          {isLocked && (
            <>
              <DetailField label={fields.start}>
                <p className={PILL_CLASS}>{formatDateTime(startedAt)}</p>
              </DetailField>
              <DetailField label={fields.end}>
                <p className={PILL_CLASS}>{formatDateTime(endedAt)}</p>
              </DetailField>
              <DetailField label={fields.distance}>
                <p className={PILL_CLASS}>{initialKm || EMPTY}</p>
              </DetailField>
              <DetailField label={fields.ascent}>
                <p className={PILL_CLASS}>{initialAscent || EMPTY}</p>
              </DetailField>
            </>
          )}
          <DetailField label={fields.source}>
            <p className={PILL_CLASS}>{zhTW.detail.source[activity.source]}</p>
          </DetailField>
        </>
      )}

      <SectionDivider label={fields.autoCalc} />

      <div className="grid grid-cols-2 gap-x-5 gap-y-4 md:col-span-2 md:gap-x-6">
        <DetailField label={fields.paceSpeed}>
          <p data-testid="pace" className={PILL_CLASS}>
            {paceText ? `${paceText} ${isRide ? zhTW.unit.speed : zhTW.unit.pace}` : EMPTY}
          </p>
        </DetailField>
        {/* 熱量要依體重與速度計算，等儲存（#31）一起做 */}
        <DetailField label={fields.kcal}>
          <p className={PILL_CLASS}>{isKcalKnown ? Math.round(activity.kcal) : EMPTY}</p>
        </DetailField>
      </div>

      <div className="flex items-center justify-between gap-4 md:col-span-2">
        <button
          type="button"
          onClick={onCancel}
          className="focus-ring press-bounce inline-flex h-11 w-29 cursor-pointer items-center justify-center rounded-full border-2 border-primary bg-surface text-body font-bold"
        >
          {isEdit ? zhTW.record.restore : zhTW.record.cancel}
        </button>
        <button
          type="button"
          disabled={!canSubmit}
          onClick={openConfirm}
          className="focus-ring press-bounce inline-flex h-11 w-29 cursor-pointer items-center justify-center rounded-full bg-primary text-body font-bold text-surface disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitLabel}
        </button>
      </div>
      <Dialog
        isOpen={isConfirming}
        tone={
          isImporting ? 'pending' : isDuplicate ? 'warning' : importFailure ? 'error' : 'success'
        }
        title={
          isImporting
            ? zhTW.record.importingTitle
            : isDuplicate
              ? zhTW.record.duplicateTitle
              : importFailure
                ? zhTW.record.importFailedTitle
                : isEdit
                  ? zhTW.record.confirmSaveTitle
                  : isUntitled
                    ? zhTW.record.confirmUntitledTitle
                    : zhTW.record.confirmTitle
        }
        description={
          onReload
            ? zhTW.record.conflict
            : isImporting
              ? isLargeUpload
                ? zhTW.record.largeFileWait
                : zhTW.record.importingDescription
              : isDuplicate
                ? zhTW.record.duplicateDescription
                : importFailure
                  ? importFailure
                  : isUntitled
                    ? zhTW.record.confirmUntitledDescription(defaultTitle)
                    : isEdit
                      ? zhTW.record.confirmSaveDescription
                      : zhTW.record.confirmDescription
        }
        onClose={() => {
          if (!isLargeUpload) closeConfirm();
        }}
      >
        {/* 大檔上傳送出後無法中斷，關掉視窗會讓使用者重送而重複匯入 */}
        <Button size="dialog" variant="white" disabled={isLargeUpload} onClick={closeConfirm}>
          {zhTW.record.cancel}
        </Button>
        <Button
          size="dialog"
          variant="primary"
          disabled={isSaving}
          onClick={() => {
            if (onReload) {
              onReload();
              return;
            }
            onSubmit({
              title: isUntitled ? defaultTitle : title.trim(),
              type,
              startedAt,
              endedAt,
              distanceM: keepsNoDistance ? null : distanceM,
              source: activity?.source ?? (measured ? 'web_gps' : source),
              note: note.trim() || null,
              // 已選的加上還沒按確認的輸入
              tagNames: mergeTagNames(tagNames, parseTagNames(tagDraft)),
              mood,
              ...(isEdit ? { ascentM } : {}),
              ...(source === 'gpx' && sourceFile
                ? { file: sourceFile, confirmDuplicate: isDuplicate }
                : {}),
            });
          }}
        >
          {onReload
            ? zhTW.record.reload
            : isDuplicate
              ? zhTW.record.importAnyway
              : isEdit
                ? zhTW.record.confirm
                : zhTW.record.create}
        </Button>
      </Dialog>
    </section>
  );
}
