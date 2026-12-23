import { useState } from 'react';
import { useNavigate } from 'react-router';

import { ErrorState } from '@/components/ErrorState';
import { PencilIcon } from '@/components/icons/PencilIcon';
import { LoadingState } from '@/components/LoadingState';
import { SceneryPageFrame } from '@/components/SceneryPageFrame';
import { CharacterStage, WornItems } from '@/features/character';
import { useProfile } from '@/features/user';
import { zhTW } from '@/locales/zh-TW';
import type { DisplayKey } from '@/types/api/friends';

import type { MyStats } from '../api';
import { useMyDisplay, useMyStats } from '../hooks/useFriends';
import { MyAvatar } from './MyAvatar';
import { MyStatusDialog } from './MyStatusSection';
import { ShowcaseBadges } from './ShowcaseBadges';
import { STAT_CARD_CLASS } from './statCard';
import { ShowcasePicker } from './ShowcasePicker';
import { itemLabel } from './ProfileDisplayEditor';
import { DISPLAY_STAGE } from '../displayStage';

const text = zhTW.friend;

function valueOf(key: DisplayKey, type: 'walk' | 'run' | 'ride', stats: MyStats): string {
  switch (key) {
    case 'character':
      return text.characterValue;
    case 'outfits':
      return text.outfitsValue(stats.outfitCount);
    case 'badges':
      return text.badgesValue(stats.badgeCount);
    case 'badgeShowcase':
      return '';
    case 'activeDays':
      return text.daysValue(stats.activeDays[type]);
  }
}

// 自己的詳細（FR-FRND-15）：和好友看到的樣子一樣，只列設為顯示的項目；右上角筆圖示編輯
export function MyDetailPage() {
  const navigate = useNavigate();
  const { profile } = useProfile();
  const display = useMyDisplay();
  const stats = useMyStats();
  const [isEditing, setIsEditing] = useState(false);
  const [isPickingBadges, setIsPickingBadges] = useState(false);

  let body;
  if (display.isError || stats.isError) {
    body = (
      <ErrorState
        title={text.status.loadFailedTitle}
        onRetry={() => {
          void display.refetch();
          void stats.refetch();
        }}
      />
    );
  } else if (!display.data || !stats.data) {
    body = <LoadingState heightClass="min-h-[50dvh]" />;
  } else {
    const { activityType, items } = display.data;
    const shown = items.filter((item) => item.visible);
    // 全部關閉時：上方只留展示區，下方卡片只有大頭貼、名稱與編輯鈕
    const isAllHidden = shown.length === 0;
    body = (
      <div className="flex flex-col items-center gap-5">
        {(isAllHidden || shown.some((item) => item.key === 'character')) && (
          <CharacterStage
            activityType={activityType}
            period={display.data.period}
            {...DISPLAY_STAGE}
          />
        )}
        <section
          aria-label={profile?.nickname ?? text.list.me}
          className="flex w-full flex-col gap-3 rounded-card bg-surface p-3"
        >
          <header className="flex items-center gap-3">
            <MyAvatar className="size-14" />
            <h2 className="min-w-0 flex-1 text-button font-bold break-words">
              {profile?.nickname ?? ''}
              <span className="ml-2 text-small text-muted">{text.list.me}</span>
            </h2>
            <button
              type="button"
              aria-label={text.list.editMine}
              onClick={() => setIsEditing(true)}
              className="focus-ring press-bounce flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-primary"
            >
              <PencilIcon className="size-6" />
            </button>
          </header>
          {!isAllHidden && (
            <ul className="@container grid grid-cols-2 gap-3">
              {shown.map((item) =>
                item.key === 'character' ? (
                  <li
                    key={item.key}
                    className="col-span-2 flex min-w-0 flex-col items-center gap-2 rounded-card border-2 border-line bg-surface p-3 text-center"
                  >
                    <span className="text-body text-muted">
                      {itemLabel(item.key, activityType)}
                    </span>
                    <WornItems />
                  </li>
                ) : item.key === 'badgeShowcase' ? (
                  <li
                    key={item.key}
                    className="col-span-2 flex min-h-28 min-w-0 flex-col items-center justify-center gap-2 rounded-card border-2 border-line bg-surface p-3 text-center"
                  >
                    {/* 標題列：右邊的筆圖示開啟徽章選擇 */}
                    <div className="relative flex w-full items-center justify-center">
                      <span className="text-body text-muted">
                        {itemLabel(item.key, activityType)}
                      </span>
                      <button
                        type="button"
                        aria-label={text.status.showcaseEdit}
                        onClick={() => setIsPickingBadges(true)}
                        className="focus-ring press-bounce absolute top-1/2 -right-2 flex size-11 -translate-y-1/2 shrink-0 cursor-pointer items-center justify-center rounded-full text-primary"
                      >
                        <PencilIcon className="size-6" />
                      </button>
                    </div>
                    <ShowcaseBadges ids={display.data.showcaseBadgeIds} />
                  </li>
                ) : (
                  <li key={item.key} className={STAT_CARD_CLASS}>
                    <span className="text-body text-muted">
                      {itemLabel(item.key, activityType)}
                    </span>
                    <span className="text-title font-bold">
                      {valueOf(item.key, activityType, stats.data)}
                    </span>
                  </li>
                ),
              )}
            </ul>
          )}
        </section>
        {isEditing && <MyStatusDialog onClose={() => setIsEditing(false)} />}
        {isPickingBadges && (
          <ShowcasePicker display={display.data} onClose={() => setIsPickingBadges(false)} />
        )}
      </div>
    );
  }

  return (
    <SceneryPageFrame
      title={profile?.nickname ?? text.title}
      // 返回一律回到好友列表
      onBack={() => void navigate('/friends')}
      backFallback="/friends"
      hasMobileActions
      isWide
      isCreamInDialog
    >
      {body}
    </SceneryPageFrame>
  );
}
