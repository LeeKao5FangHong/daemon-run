import { lazy, Suspense, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';

import { ActivityTag } from '@/components/ActivityTag';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { Toast } from '@/components/Toast';
import { Skeleton } from '@/components/Skeleton';
import { HeaderScenery } from '@/components/HeaderScenery';
import { PageTitleRow } from '@/components/PageTitleRow';
import { useErrorSfx } from '@/hooks/useErrorSfx';
import { useGoBack } from '@/hooks/useGoBack';
import { isLeaveBlocked } from '@/lib/leaveGuard';
import { ApiError } from '@/lib/apiError';
import { requestEntryGuide } from '@/lib/entryGuideStore';
import { formatDate, formatTimeRange } from '@/lib/formatActivity';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import type { ActivityDetail } from '../types';
import { useActivity } from '../hooks/useActivity';
import { useDeleteActivities } from '../hooks/useDeleteActivities';
import { useSetHidden } from '../hooks/useSetHidden';
import { DeleteConfirmDialog } from './DeleteConfirmDialog';
import { DetailStats } from './DetailStats';
import { EditHistorySheet } from './EditHistoryPanel';
import { KcalBreakdownTable } from './KcalBreakdownTable';
import { MoodMark } from './MoodMark';
import { SegmentNotes } from './SegmentNotes';
import { ShareMenu } from './ShareMenu';

// 地圖程式較大，沒有軌跡的紀錄不載入
const RouteMap = lazy(() => import('./RouteMap').then((module) => ({ default: module.RouteMap })));

const ACTION_CLASS =
  'focus-ring press-bounce inline-flex h-12 cursor-pointer items-center justify-center rounded-full border-2 text-button font-bold';

// 紀錄詳情（FR-DTL-01～03），外觀依 Penpot「46_Record_Detail」的內容，背景與建立紀錄頁相同。
// 頁首由本頁自己畫（AppShell 的 hasPageHeader），只有下面的內容捲動。
// 按「編輯紀錄」後原地換成編輯表單；表單屬建立紀錄功能，由路由層傳入
type ActivityDetailPageProps = {
  renderEditor: (activity: ActivityDetail, close: () => void) => ReactNode;
};

export function ActivityDetailPage({ renderEditor }: ActivityDetailPageProps) {
  const [isEditing, setIsEditing] = useState(false);
  // 側邊選單的「編修紀錄」連到 ?edits=1，開啟編修紀錄面板
  const [searchParams, setSearchParams] = useSearchParams();
  const isShowingEdits = searchParams.get('edits') === '1';
  const { activityId = '' } = useParams();
  const { data: activity, error, isPending, refetch } = useActivity(activityId);
  // 不存在與屬於他人都顯示同樣的畫面，不透露差別（NFR-COM-02）
  const isNotFound = error instanceof ApiError && error.status === 404;
  useErrorSfx(isNotFound ? zhTW.detail.notFoundTitle : undefined);
  const goBack = useGoBack('/history');
  const navigate = useNavigate();
  const location = useLocation();
  const remove = useDeleteActivities();
  const hide = useSetHidden(activityId);
  const [isConfirming, setIsConfirming] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' }>();

  function closeEdits() {
    // 從選單開的面板多了一筆瀏覽紀錄，收起時退回去，返回鈕才不用按兩次
    if ((location.state as { isFromMenu?: boolean } | null)?.isFromMenu) {
      void navigate(-1);
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.delete('edits');
    setSearchParams(next, { replace: true });
  }

  function closeConfirm() {
    setIsConfirming(false);
    remove.reset();
  }

  // 刪除後移到「最近刪除」，回列表（取代這一頁的歷史紀錄，返回不會再回到已刪除的紀錄）
  function confirmDelete() {
    remove.mutate([activityId], {
      onSuccess: () => {
        showToast(zhTW.toast.deleted);
        requestEntryGuide('recentlyDeleted');
        void navigate('/history', { replace: true });
      },
    });
  }

  function toggleHidden({ isHidden, version }: ActivityDetail) {
    hide.mutate(
      { isHidden: !isHidden, version },
      {
        onSuccess: () =>
          setToast({
            message: isHidden ? zhTW.detail.unhidden : zhTW.detail.hidden,
            tone: 'success',
          }),
        onError: (failure) =>
          setToast({
            message:
              failure instanceof ApiError && failure.code === 'conflict'
                ? zhTW.record.conflict
                : zhTW.detail.hideError,
            tone: 'error',
          }),
      },
    );
  }

  function renderBody() {
    if (isPending) {
      return (
        <LoadingState>
          <Skeleton className="h-16" />
          <Skeleton className="h-40 rounded-card" />
          <Skeleton className="h-24 rounded-card" />
        </LoadingState>
      );
    }

    if (isNotFound) {
      return (
        <div role="alert" className="flex flex-col items-center gap-3 px-6 py-10 text-center">
          <h2 className="text-title">{zhTW.detail.notFoundTitle}</h2>
          <p className="text-body text-muted">{zhTW.detail.notFoundDescription}</p>
          <Link
            to="/history"
            data-sfx="button"
            className="focus-ring press-bounce mt-3 inline-flex h-13 w-37.5 items-center justify-center rounded-input border-2 bg-pink text-button-l"
          >
            {zhTW.detail.backToHistory}
          </Link>
        </div>
      );
    }

    if (error || !activity) return <ErrorState onRetry={() => void refetch()} />;

    return (
      <>
        {/* 標題與日期時間在左；右欄上面是分享、下面是運動心情（只顯示選擇的）。
            兩欄等高：心情圖示的底部和運動類型的底部對齊 */}
        <div className="flex justify-between gap-3 wide:col-span-2">
          <div className="flex min-w-0 flex-col justify-between gap-2">
            {/* 標籤接在標題後面；標題太長時整組換行 */}
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <h2 className="text-title">{activity.title}</h2>
              {activity.tagNames.length > 0 && (
                <ul aria-label={zhTW.detail.tags} className="flex flex-wrap gap-1.5">
                  {activity.tagNames.map((name) => (
                    <li
                      key={name}
                      className="rounded-full border-2 border-primary bg-lime px-2.5 text-small font-bold"
                    >
                      #{name}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-small text-muted">
              <ActivityTag type={activity.type} />
              {/* 已隱藏的紀錄在「已編輯」左邊標示 */}
              {activity.isHidden && (
                <span className="rounded-full bg-line px-2 text-caption">
                  {zhTW.history.hidden}
                </span>
              )}
              {activity.edits.length > 0 && (
                <span className="rounded-full bg-line px-2 text-caption">{zhTW.detail.edited}</span>
              )}
              <span>
                {formatDate(activity.startedAt)}{' '}
                {formatTimeRange(activity.startedAt, activity.endedAt)}
              </span>
            </div>
          </div>
          {/* 手機：分享按鈕位置在上、心情在下；網頁版：心情移到分享按鈕左邊，同一排 */}
          <div className="flex w-12 shrink-0 flex-col items-center justify-between gap-2 wide:w-auto wide:flex-row-reverse wide:items-center wide:justify-start wide:self-start">
            {/* 分享按鈕的位置（按鈕本身放在卡片右上角） */}
            <div aria-hidden="true" className="size-11 print:hidden" />
            {activity.mood && <MoodMark mood={activity.mood} className="size-12 shrink-0" />}
          </div>
        </div>
        {/* 寬到放得下兩欄（或列印）時分左右兩欄：左邊地圖與必填資料，右邊其餘資訊；窄螢幕維持單欄 */}
        <div className="contents wide:flex wide:flex-col wide:gap-2 wide:self-stretch">
          {activity.route && (
            <Suspense fallback={<Skeleton className="h-44 rounded-card" />}>
              <RouteMap route={activity.route} />
            </Suspense>
          )}
          <DetailStats
            activity={activity}
            onCopy={(ok) =>
              setToast(
                ok
                  ? { message: zhTW.detail.copied, tone: 'success' }
                  : { message: zhTW.detail.copyFailed, tone: 'error' },
              )
            }
          />
        </div>
        <div className="contents wide:flex wide:flex-col wide:gap-2">
          <KcalBreakdownTable activity={activity} />
          {activity.note !== null && (
            <section className="flex flex-col gap-2 rounded-card border-2 border-primary bg-surface px-5 py-4 shadow-card">
              <h2 className="text-body font-bold">{zhTW.detail.note}</h2>
              {/* 「備註」下方的分隔線，在卡片裡 */}
              <hr className="border-t-2 border-primary/30" />
              <p className="text-body">{activity.note}</p>
            </section>
          )}
        </div>
        <div className="wide:col-span-2">
          <SegmentNotes activity={activity} />
        </div>
        <p className="text-small text-muted wide:col-span-2">
          {zhTW.detail.sourceLabel(zhTW.detail.source[activity.source])}
        </p>
        <div
          data-tour="detail-actions"
          className="flex gap-3 wide:col-span-2 wide:pt-2 print:hidden"
        >
          <button
            type="button"
            onClick={() => setIsConfirming(true)}
            className={`${ACTION_CLASS} w-22 shrink-0 border-error bg-surface text-error`}
          >
            {zhTW.detail.delete}
          </button>
          <button
            type="button"
            data-tour="detail-hide"
            data-hidden={activity.isHidden}
            aria-busy={hide.isPending}
            disabled={hide.isPending}
            onClick={() => toggleHidden(activity)}
            className={`${ACTION_CLASS} w-22 shrink-0 border-primary bg-surface`}
          >
            {activity.isHidden ? zhTW.detail.unhide : zhTW.detail.hide}
          </button>
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className={`${ACTION_CLASS} flex-1 border-primary bg-primary text-surface night:border-white night:bg-surface night:text-white`}
          >
            {zhTW.detail.edit}
          </button>
        </div>
      </>
    );
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* 與建立紀錄頁相同：手機版整頁漸層，山露在底部；電腦版是米白底 */}
      <div
        aria-hidden="true"
        className="absolute inset-0 overflow-hidden bg-sky-morning lg:hidden print:hidden"
      >
        <HeaderScenery />
      </div>
      <header
        data-tour="detail-header"
        className="relative z-10 mx-auto w-full max-w-240 shrink-0 px-6 print:max-w-none print:px-0"
      >
        <PageTitleRow
          title={isEditing ? zhTW.detail.edit : zhTW.detail.title}
          // 編輯中按返回只離開編輯，不儲存
          onBack={
            isEditing
              ? () => {
                  // 編輯中有改動時，由編輯表單先詢問
                  if (!isLeaveBlocked()) setIsEditing(false);
                }
              : goBack
          }
          // 手機版右側讓出通知與選單按鈕，高度與它們所在的頁首相同
          className="max-lg:h-18 max-lg:pr-26 wide:border-b-2 wide:border-primary/30"
          titleClassName="print:text-body"
        />
      </header>
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain print:overflow-visible">
        <div className="mx-auto w-full max-w-100 px-3.5 pt-2 pb-16 md:max-w-240 md:px-6 print:max-w-none print:p-0">
          {isEditing && activity ? (
            renderEditor(activity, () => setIsEditing(false))
          ) : (
            // 資料放在與建立紀錄頁相同的米白圓角卡片裡
            <div
              data-tour="detail-content"
              className="relative flex flex-col gap-4 rounded-card bg-cream px-3 py-5 wide:grid wide:grid-cols-[calc((100%-0.5rem)/2)_1fr] wide:items-start wide:gap-x-4 wide:gap-y-2 lg:bg-transparent lg:p-0 print:bg-transparent print:p-0"
            >
              {/* 固定同一顆：載入中就能分享，載入完成時打開的選單不會收起來 */}
              <div className="absolute top-5 right-3.5 z-10 wide:top-0 wide:right-0.5">
                <ShareMenu title={activity?.title} />
              </div>
              {renderBody()}
            </div>
          )}
        </div>
      </div>
      {isShowingEdits && <EditHistorySheet edits={activity?.edits ?? []} onClose={closeEdits} />}
      <Toast message={toast?.message} tone={toast?.tone} onDismiss={() => setToast(undefined)} />
      <DeleteConfirmDialog
        isOpen={isConfirming}
        count={1}
        title={zhTW.detail.deleteTitle}
        isDeleting={remove.isPending}
        hasError={remove.isError}
        onCancel={closeConfirm}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
