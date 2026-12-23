import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';

import { StarIcon } from '@/components/icons/StarIcon';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { SceneryPageFrame } from '@/components/SceneryPageFrame';
import { CharacterStage, WornItems, useMascotLookOf } from '@/features/character';
import { zhTW } from '@/locales/zh-TW';
import type { DisplayKey, Friend } from '@/types/api/friends';

import { useFriends, useSetFavorite } from '../hooks/useFriends';
import { FriendAvatar } from './FriendAvatar';
import { FriendMoreMenu } from './FriendMoreMenu';
import { FriendRemarkEditor } from './FriendRemarkEditor';
import { LastSeenTag } from './LastSeenTag';
import { NudgeButton } from './NudgeButton';
import { ShowcaseBadges } from './ShowcaseBadges';
import { STAT_CARD_CLASS } from './statCard';
import { WrapRow } from './WrapRow';
import { DISPLAY_STAGE } from '../displayStage';

const text = zhTW.friend;

// 好友的一張數值卡片；值只來自對方設為顯示的欄位
function statOf(friend: Friend, key: DisplayKey): { label: string; value: string } {
  switch (key) {
    case 'character':
      return { label: text.items.character, value: text.characterValue };
    case 'outfits':
      return { label: text.items.outfits, value: text.outfitsValue(friend.outfitCount ?? 0) };
    case 'badges':
      return { label: text.items.badges, value: text.badgesValue(friend.badgeCount ?? 0) };
    case 'badgeShowcase':
      return { label: text.items.badgeShowcase, value: '' };
    case 'activeDays':
      return {
        label: text.items.activeDays(zhTW.activityType[friend.activityType]),
        value: text.daysValue(friend.activeDays ?? 0),
      };
  }
}

function FriendStage({ friend }: { friend: Friend }) {
  const look = useMascotLookOf(friend.look);
  return (
    <CharacterStage
      look={look}
      activityType={friend.activityType}
      period={friend.period}
      {...DISPLAY_STAGE}
    />
  );
}

// 好友頁（FR-FRND-07、08）：版型沿用角色衣櫃，上方預覽好友的吉祥物，下方的卡片改成各類數值
export function FriendDetailPage() {
  const navigate = useNavigate();
  const friends = useFriends();
  const setFavorite = useSetFavorite();
  const { friendId } = useParams();
  const [isEditingRemark, setIsEditingRemark] = useState(false);

  let body;
  if (friends.isError) {
    body = <ErrorState title={text.loadFailedTitle} onRetry={() => void friends.refetch()} />;
  } else if (!friends.data) {
    body = <LoadingState heightClass="min-h-[50dvh]" />;
  } else if (!friends.data.some((item) => item.id === friendId)) {
    body = (
      <EmptyState
        title={text.list.noResult}
        description={text.list.notFoundHint}
        actionLabel={text.title}
        onAction={() => void navigate('/friends')}
      />
    );
  } else {
    const friend = friends.data.find((item) => item.id === friendId)!;
    const label = friend.remark ?? friend.name;
    body = (
      <div className="flex flex-col items-center gap-5">
        {/* 展示區、頭像、名稱、更多與催促鈕固定顯示，不管對方關閉哪些項目；項目只決定下方的卡片 */}
        <FriendStage friend={friend} />
        <section
          aria-label={friend.name}
          className="flex w-full flex-col gap-3 rounded-card bg-surface p-3"
        >
          <header>
            <WrapRow
              className="lg:gap-3"
              main={
                // 頭像與名稱同一組：名稱太長時，這一組獨佔一行（名稱在頭像右邊折行），其餘換到下一行
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <FriendAvatar look={friend.look} className="size-14 shrink-0" />
                  <div className="min-w-0 flex-1">
                    {/* 好友名（備註名）：備註名用淺藍字，沒有備註就不顯示 */}
                    <h2 className="text-button font-bold break-words max-lg:line-clamp-3">
                      {friend.name}
                      {friend.remark && <span className="text-sky-top">（{friend.remark}）</span>}
                    </h2>
                  </div>
                </div>
              }
              lastSeen={
                <LastSeenTag
                  bucket={friend.lastSeen ?? 'never'}
                  className="mr-2 shrink-0 text-small max-lg:mr-0.5"
                />
              }
              nudge={<NudgeButton friendId={friend.id} isNudged={friend.isNudgedToday} />}
              more={
                <FriendMoreMenu
                  friendId={friend.id}
                  name={label}
                  onEditRemark={() => setIsEditingRemark(true)}
                  onDone={() => {
                    void navigate('/friends');
                  }}
                />
              }
            />
          </header>
          {isEditingRemark && (
            <FriendRemarkEditor
              key={friend.id}
              friendId={friend.id}
              remark={friend.remark}
              onClose={() => setIsEditingRemark(false)}
            />
          )}
          {friend.items.length > 0 && (
            <ul className="@container grid grid-cols-2 gap-3">
              {friend.items.map((key) => {
                const stat = statOf(friend, key);
                // 角色展示：穿戴物品（至多 5 個，左到右，沒穿的分類不顯示）只放在這張卡片裡，卡片占整排
                if (key === 'character') {
                  return (
                    <li
                      key={key}
                      className="col-span-2 flex min-w-0 flex-col items-center gap-2 rounded-card border-2 border-line bg-surface p-3 text-center"
                    >
                      <span className="text-body text-muted">{stat.label}</span>
                      <WornItems look={friend.look} />
                    </li>
                  );
                }
                if (key === 'badgeShowcase') {
                  return (
                    <li
                      key={key}
                      className="col-span-2 flex min-h-28 min-w-0 flex-col items-center justify-center gap-2 rounded-card border-2 border-line bg-surface p-3 text-center"
                    >
                      <span className="text-body text-muted">{stat.label}</span>
                      <ShowcaseBadges ids={friend.showcaseBadgeIds ?? []} />
                    </li>
                  );
                }
                return (
                  <li key={key} className={STAT_CARD_CLASS}>
                    <span className="text-body text-muted">{stat.label}</span>
                    <span className="text-title font-bold">{stat.value}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    );
  }

  // 標題是好友名（備註名）；沒有備註就只有好友名；找不到好友時用「好友」
  const current = friends.data?.find((item) => item.id === friendId);
  // 備註名用淺藍字
  // 星星與名字用 flex 垂直置中，名字才會和左邊的返回鍵水平對齊（原本用 inline 排，星星 44px 會把文字墊歪）
  const pageTitle = current ? (
    <span className="flex items-center">
      {/* 標題名字左邊的星星：加入或取消最愛 */}
      <button
        type="button"
        aria-pressed={current.isFavorite}
        aria-label={
          current.isFavorite ? text.list.unfavorite(current.name) : text.list.favorite(current.name)
        }
        onClick={() =>
          setFavorite.mutate({
            friendId: current.id,
            isFavorite: !current.isFavorite,
            name: current.name,
          })
        }
        className={`focus-ring mr-1 inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full ${current.isFavorite ? 'text-yellow' : 'text-muted'}`}
      >
        <StarIcon isFilled={current.isFavorite} className="size-6" />
      </button>
      <span className="min-w-0 truncate">
        {current.name}
        {current.remark && <span className="text-sky-top">（{current.remark}）</span>}
      </span>
    </span>
  ) : (
    text.title
  );

  return (
    <SceneryPageFrame
      title={pageTitle}
      // 返回一律回到好友列表（不管從哪裡進來）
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
