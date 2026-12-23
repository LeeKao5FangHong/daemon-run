import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { SceneryPageFrame } from '@/components/SceneryPageFrame';
import { CharacterStage, useMascotLookOf } from '@/features/character';
import { zhTW } from '@/locales/zh-TW';
import type { DisplayKey, Friend } from '@/types/api/friends';

import { displayNameOf } from '../displayName';
import { useFriends } from '../hooks/useFriends';
import { FriendAvatar } from './FriendAvatar';
import { FriendMoreMenu } from './FriendMoreMenu';
import { FriendRemarkEditor } from './FriendRemarkEditor';
import { NudgeButton } from './NudgeButton';

const text = zhTW.friend;

// 好友的一張數值卡片；值只來自對方設為顯示的欄位
function statOf(friend: Friend, key: DisplayKey): { label: string; value: string } {
  switch (key) {
    case 'character':
      return { label: text.items.character, value: text.characterValue };
    case 'lastSeen':
      return { label: text.items.lastSeen, value: text.lastSeen[friend.lastSeen ?? 'never'] };
    case 'badges':
      return { label: text.items.badges, value: text.badgesValue(friend.badgeCount ?? 0) };
    case 'activeDays':
      return {
        label: text.items.activeDays(zhTW.activityType[friend.activityType]),
        value: text.daysValue(friend.activeDays ?? 0),
      };
  }
}

function FriendStage({ friend }: { friend: Friend }) {
  const look = useMascotLookOf(friend.look);
  return <CharacterStage look={look} className="h-72" mascotClassName="h-44" />;
}

// 好友頁（FR-FRND-07、08）：版型沿用角色衣櫃，上方預覽好友的吉祥物，下方的卡片改成各類數值
export function FriendsPage() {
  const navigate = useNavigate();
  const friends = useFriends();
  const [selectedId, setSelectedId] = useState<string>();
  const [isEditingRemark, setIsEditingRemark] = useState(false);

  let body;
  if (friends.isError) {
    body = <ErrorState title={text.loadFailedTitle} onRetry={() => void friends.refetch()} />;
  } else if (!friends.data) {
    body = <LoadingState heightClass="min-h-[50dvh]" />;
  } else if (friends.data.length === 0) {
    body = (
      <EmptyState
        title={text.empty.title}
        description={text.empty.description}
        actionLabel={text.addFriend}
        onAction={() => void navigate('/friends/add')}
      />
    );
  } else {
    const list = friends.data;
    const friend = list.find((item) => item.id === selectedId) ?? list[0]!;
    const name = displayNameOf(friend);
    const hasCharacter = friend.items.includes('character');
    body = (
      <div className="flex flex-col items-center gap-5">
        {/* 對方把「角色展示」隱藏時，不顯示對方的吉祥物（頭像固定顯示） */}
        {hasCharacter && <FriendStage friend={friend} />}
        <ul aria-label={text.switcherLabel} className="flex w-full gap-2 overflow-x-auto pb-1">
          {list.map((item) => {
            const itemName = displayNameOf(item);
            const isSelected = item.id === friend.id;
            return (
              <li key={item.id} className="shrink-0">
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    setSelectedId(item.id);
                    setIsEditingRemark(false);
                  }}
                  className={`focus-ring flex cursor-pointer flex-col items-center gap-1 rounded-card border-2 px-2 py-1.5 ${isSelected ? 'border-primary bg-lime' : 'border-line bg-surface'}`}
                >
                  <FriendAvatar look={item.look} className="size-10" />
                  <span className="max-w-20 truncate text-caption font-bold">
                    {itemName.primary}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <section
          aria-label={name.primary}
          className="flex w-full flex-col gap-3 rounded-card bg-surface p-3"
        >
          <header className="flex items-center gap-3">
            <FriendAvatar look={friend.look} className="size-14" />
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-button font-bold">{name.primary}</h2>
              {name.secondary && (
                <p className="truncate text-caption text-muted">
                  {text.remark.originalName(name.secondary)}
                </p>
              )}
            </div>
          </header>
          <div className="flex flex-wrap items-center gap-2">
            <NudgeButton friendId={friend.id} />
            <Button
              variant="white"
              size="pill"
              aria-expanded={isEditingRemark}
              onClick={() => setIsEditingRemark(!isEditingRemark)}
            >
              {text.remark.edit}
            </Button>
            <FriendMoreMenu
              friendId={friend.id}
              name={name.primary}
              onDone={() => {
                setSelectedId(undefined);
                setIsEditingRemark(false);
              }}
            />
          </div>
          {isEditingRemark && (
            <FriendRemarkEditor
              key={friend.id}
              friendId={friend.id}
              remark={friend.remark}
              onClose={() => setIsEditingRemark(false)}
            />
          )}
          <ul className="grid grid-cols-2 gap-3">
            {friend.items.map((key) => {
              const stat = statOf(friend, key);
              return (
                <li
                  key={key}
                  className="flex min-h-24 min-w-0 flex-col items-center justify-center gap-1 rounded-card border-2 border-line bg-surface p-3 text-center"
                >
                  <span className="text-caption text-muted">{stat.label}</span>
                  <span className="text-small font-bold">{stat.value}</span>
                </li>
              );
            })}
          </ul>
        </section>
        <Link
          to="/friends/blocked"
          className="focus-ring text-small font-bold text-muted underline underline-offset-4"
        >
          {text.more.blockedList}
        </Link>
      </div>
    );
  }

  return (
    <SceneryPageFrame
      title={text.title}
      backFallback="/"
      hasMobileActions
      isWide
      isCreamInDialog
      action={
        <Link
          to="/friends/add"
          className="focus-ring press-bounce flex items-center justify-center gap-1.5 rounded-full border-2 border-primary bg-surface px-4 py-1.5 text-small font-bold"
        >
          {text.addFriend}
        </Link>
      }
    >
      {body}
    </SceneryPageFrame>
  );
}
