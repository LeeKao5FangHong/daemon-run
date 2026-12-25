import { useCallback, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { SearchIcon } from '@/components/icons/SearchIcon';
import { PlusIcon } from '@/components/icons/PlusIcon';
import { SortIcon } from '@/components/icons/SortIcon';
import { StarIcon } from '@/components/icons/StarIcon';
import { HeaderScenery } from '@/components/HeaderScenery';
import { LoadingState } from '@/components/LoadingState';
import { SceneryPageFrame } from '@/components/SceneryPageFrame';
import { TextField } from '@/components/TextField';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { zhTW } from '@/locales/zh-TW';
import { MAX_FRIENDS } from '@/types/api/friends';

import { useFriendRequests, useFriends, useSetFavorite } from '../hooks/useFriends';
import { filterFriends, sortFriends, type FriendSort } from '../listRules';
import { FriendAvatar } from './FriendAvatar';
import { FriendRequestsDialog } from './FriendRequests';
import { FloatingMenu } from './FloatingMenu';
import { LastSeenTag } from './LastSeenTag';
import { FriendMoreMenu } from './FriendMoreMenu';
import { FriendRemarkEditor } from './FriendRemarkEditor';
import { MyCard } from './MyCard';
import { NudgeButton } from './NudgeButton';
import { WrapRow } from './WrapRow';

const text = zhTW.friend;
const SORTS: FriendSort[] = ['added', 'lastSeen', 'name'];

// 好友列表（FR-FRND-07）：搜尋、排序、最愛（星星）；卡片是頭像、名稱、上線區間與催運動，點卡片進好友詳細
export function FriendsPage() {
  const navigate = useNavigate();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const friends = useFriends();
  const setFavorite = useSetFavorite();
  const requests = useFriendRequests();
  // 好友申請通知會帶 ?requests=1 進來，直接開好友申請視窗
  const [params, setParams] = useSearchParams();
  const [isRequestsOpen, setIsRequestsOpen] = useState(params.get('requests') === '1');
  const closeRequests = () => {
    setIsRequestsOpen(false);
    if (params.has('requests')) setParams({}, { replace: true });
  };
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<FriendSort>('added');
  const [isSortOpen, setIsSortOpen] = useState(false);
  const sortButtonRef = useRef<HTMLButtonElement>(null);
  const closeSort = useCallback(() => setIsSortOpen(false), []);

  const actions = (
    <div className="flex items-center gap-2">
      {/* 好友申請在「黑名單」左邊，有待回覆的申請時顯示數量 */}
      <button
        type="button"
        onClick={() => setIsRequestsOpen(true)}
        className="focus-ring press-bounce flex cursor-pointer items-center justify-center gap-1.5 rounded-full border-2 border-primary bg-surface px-3 py-1.5 text-body font-bold whitespace-nowrap text-primary max-lg:h-11 max-lg:py-0 lg:px-4"
      >
        {text.requests.open}
        {requests.data !== undefined && requests.data.length > 0 && (
          <span className="flex min-w-5 items-center justify-center rounded-full bg-error px-1 text-small leading-5 text-white">
            {requests.data.length}
          </span>
        )}
      </button>
      {/* 黑名單在「加好友」左邊 */}
      <Link
        to="/friends/blocked"
        className="focus-ring press-bounce flex items-center justify-center gap-1.5 rounded-full border-2 border-primary bg-surface px-3 py-1.5 text-body font-bold whitespace-nowrap text-primary max-lg:h-11 max-lg:py-0 lg:px-4"
      >
        {text.more.blockedList}
      </Link>
      <Link
        to="/friends/add"
        aria-label={text.addFriend}
        className="focus-ring press-bounce flex items-center justify-center gap-1.5 rounded-full border-2 border-primary bg-surface px-4 py-1.5 text-body font-bold text-primary max-lg:size-11 max-lg:p-0"
      >
        {/* 手機版只顯示 +，電腦版顯示文字 */}
        <PlusIcon aria-hidden="true" className="size-6 lg:hidden" />
        <span className="max-lg:hidden">{text.addFriend}</span>
      </Link>
    </div>
  );

  // 正在編輯備註的好友
  const [remarkId, setRemarkId] = useState<string>();

  let body;
  if (friends.isError) {
    body = <ErrorState title={text.loadFailedTitle} onRetry={() => void friends.refetch()} />;
  } else if (!friends.data) {
    body = <LoadingState heightClass="min-h-[50dvh]" />;
  } else {
    const shown = sortFriends(filterFriends(friends.data, query), sort);
    const remarkFriend = friends.data.find((item) => item.id === remarkId);
    body = (
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        {/* 搜尋列以上（自己的卡片與搜尋列）：手機版背景比照運動紀錄列表的頁首，天空與山雲到搜尋列的一半為止，以下是米白底 */}
        <div className="relative z-10 flex shrink-0 flex-col gap-3 max-lg:-mx-3.5 max-lg:px-3.5 md:max-lg:-mx-6 md:max-lg:px-6">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 bottom-6.5 overflow-hidden lg:hidden"
          >
            <HeaderScenery />
          </div>
          <div className="relative">
            <MyCard />
          </div>
          <div className="relative z-10 flex items-end gap-2">
            <TextField
              label={text.list.searchLabel}
              hideLabel
              type="search"
              startIcon={<SearchIcon className="size-6" />}
              value={query}
              placeholder={text.list.searchPlaceholder}
              className="max-w-none flex-1"
              onChange={(event) => setQuery(event.target.value)}
            />
            <div className="relative">
              <Button
                ref={sortButtonRef}
                variant="white"
                size="pill"
                className="h-13! gap-2 text-body!"
                aria-haspopup="menu"
                aria-expanded={isSortOpen}
                onClick={() => setIsSortOpen(!isSortOpen)}
              >
                <SortIcon className="size-7" />
                {text.list.sortLabel}
              </Button>
              {isSortOpen && (
                <FloatingMenu
                  label={text.list.sortLabel}
                  anchorRef={sortButtonRef}
                  onClose={closeSort}
                >
                  {SORTS.map((key) => (
                    <li key={key} role="none">
                      <button
                        type="button"
                        role="menuitemradio"
                        aria-checked={sort === key}
                        className={`focus-ring w-full cursor-pointer rounded-input px-3 py-2 text-left text-[1.125rem] leading-[1.4] hover:bg-surface-hover ${sort === key ? 'font-bold' : ''}`}
                        onClick={() => {
                          setSort(key);
                          setIsSortOpen(false);
                        }}
                      >
                        {text.list.sort[key]}
                      </button>
                    </li>
                  ))}
                </FloatingMenu>
              )}
            </div>
          </div>
        </div>
        {/* 手機版：米白底從搜尋列的一半往下鋪（整個寬度、到畫面底），只有這一塊會捲動，上面的頁首不動（同運動紀錄列表）；電腦版視窗本來就是米白，不用另外鋪。
            負的上邊距 = 搜尋列高一半 26px + 間距 12px，內距補回來，內容位置不變 */}
        <div className="flex flex-1 flex-col gap-3 max-lg:-mx-3.5 max-lg:-mt-9.5 max-lg:min-h-0 max-lg:overflow-y-auto max-lg:overscroll-contain max-lg:bg-cream max-lg:px-3.5 max-lg:pt-9.5 max-lg:pb-16 md:max-lg:-mx-6 md:max-lg:px-6">
          {/* 好友數量：靠左是名稱，靠右是 目前人數/上限 */}
          {/* 左邊對齊列表上星星圖示的左緣（卡片框 2 + 內距 4 + 按鈕內空 10 = 16px）；
            右邊對齊「我」卡片箭頭 > 的右端（框 2 + 內距 12 + 圖示內空約 6.75 = 約 20.75px） */}
          <div className="flex items-center justify-between pl-4 text-small text-muted lg:pr-[20.75px]">
            <span>{text.list.countLabel}</span>
            {/* 手機版：數字在黑名單左邊，黑名單與加好友靠右；電腦版只有數字靠右 */}
            <div className="flex items-center gap-2">
              <span>{text.list.countValue(friends.data.length, MAX_FRIENDS)}</span>
              {!isDesktop && actions}
            </div>
          </div>
          {remarkFriend && (
            <FriendRemarkEditor
              key={remarkFriend.id}
              friendId={remarkFriend.id}
              remark={remarkFriend.remark}
              onClose={() => setRemarkId(undefined)}
            />
          )}
          {friends.data.length === 0 ? (
            // 還沒有好友：版面同好友列表（我的卡片、搜尋列、好友數量都在），只有好友卡片的位置換成「去加好友」的提示
            <EmptyState
              title={text.empty.title}
              description={text.empty.description}
              actionLabel={text.addFriend}
              onAction={() => void navigate('/friends/add')}
            />
          ) : shown.length === 0 ? (
            <p className="py-10 text-center text-body font-bold text-muted">{text.list.noResult}</p>
          ) : (
            <ul aria-label={text.title} className="flex flex-col gap-2">
              {shown.map((friend) => {
                return (
                  <li
                    key={friend.id}
                    className="rounded-card border-2 border-line bg-surface py-1 pr-2 pl-1 max-lg:pr-1 max-lg:pb-2"
                  >
                    <WrapRow
                      className="lg:gap-1"
                      leading={
                        <button
                          type="button"
                          aria-pressed={friend.isFavorite}
                          aria-label={
                            friend.isFavorite
                              ? text.list.unfavorite(friend.name)
                              : text.list.favorite(friend.name)
                          }
                          onClick={() =>
                            setFavorite.mutate({
                              friendId: friend.id,
                              isFavorite: !friend.isFavorite,
                              name: friend.name,
                            })
                          }
                          className={`focus-ring flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full ${friend.isFavorite ? 'text-yellow' : 'text-muted'}`}
                        >
                          <StarIcon isFilled={friend.isFavorite} className="size-6" />
                        </button>
                      }
                      main={
                        <Link
                          to={`/friends/${friend.id}`}
                          aria-label={text.list.detail(friend.name)}
                          className="focus-ring flex min-w-0 flex-1 items-center gap-3 rounded-card py-1 max-lg:min-h-[4.725rem] max-lg:py-0"
                        >
                          <FriendAvatar look={friend.look} className="size-12" />
                          {/* 好友名（備註名）同一行；備註名淺藍字。手機版名稱區的高度固定為三行（3 × 1.125rem × 1.4），不管名稱幾行，卡片一樣高 */}
                          <span className="min-w-0 text-[1.125rem] leading-[1.4] font-bold break-words lg:truncate max-lg:line-clamp-3">
                            {friend.name}
                            {friend.remark && (
                              <span className="text-sky-top">（{friend.remark}）</span>
                            )}
                          </span>
                        </Link>
                      }
                      lastSeen={
                        <>
                          {/* 點上線區間也進好友詳細；鍵盤與讀屏已有名稱那條連結，這裡不重複 */}
                          <Link
                            to={`/friends/${friend.id}`}
                            tabIndex={-1}
                            aria-hidden="true"
                            className="mr-2 flex shrink-0 items-center self-stretch text-small max-lg:mr-0.5"
                          >
                            <LastSeenTag bucket={friend.lastSeen} />
                          </Link>
                        </>
                      }
                      nudge={<NudgeButton friendId={friend.id} isNudged={friend.isNudgedToday} />}
                      more={
                        <FriendMoreMenu
                          friendId={friend.id}
                          name={friend.remark ?? friend.name}
                          onEditRemark={() => setRemarkId(friend.id)}
                          isVertical
                        />
                      }
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    );
  }

  return (
    <SceneryPageFrame
      title={text.title}
      backFallback="/"
      // 返回首頁（電腦版視窗裡也有返回鍵）
      onBack={() => void navigate('/')}
      hasMobileActions
      isFillHeight
      isWide
      isCreamInDialog
      // 手機版這兩顆按鈕在「好友數量」那一行，標題列只有電腦版才放
      action={isDesktop ? actions : undefined}
    >
      {body}
      {isRequestsOpen && <FriendRequestsDialog onClose={closeRequests} />}
    </SceneryPageFrame>
  );
}
