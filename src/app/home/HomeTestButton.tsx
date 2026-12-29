import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { GiftIcon } from '@/components/icons/GiftIcon';
import {
  badgeApi,
  badgeKeys,
  BadgeEarnedOverlay,
  resetNewBadges,
  useTestBadgeGrant,
  type OverlayItem,
} from '@/features/badge';
import {
  useClearTestOwned,
  useGrantTestCoins,
  useGrantTestOutfit,
  useResetDailyReward,
} from '@/features/character';
import { simulateNudge, useResetTestNudges } from '@/features/friend';
import { showAddToHomeBanner, useTestGoals } from '@/features/user';
import { clearSeenGuides } from '@/lib/entryGuideStore';
import { showToast } from '@/lib/toastStore';
import { clearSeenTours, setTour } from '@/lib/tourStore';
import { zhTW } from '@/locales/zh-TW';

const copy = zhTW.home.testDialog;

// 暫時：首頁捷徑裡的「測試」鈕，模擬「獲得徽章」的動畫。
// 原本的「獲得服裝」「清除已擁有」「重置今日獎勵領取」只對前端範例資料有效，角色系統接上後端（#142）時移除；
// 「清除目標設定週期」清的是前端的目標週期紀錄，目標改存後端（#168）後沒有這份紀錄，一併移除
export function HomeTestButton({
  className,
  isRound = false,
}: {
  className: string;
  // 手機版左上角的圓形圖示鈕（和通知鈕同樣式）
  isRound?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  // 剛拿到的測試服裝：用獲得徽章的同一套動畫播放
  const [grantedOutfit, setGrantedOutfit] = useState<OverlayItem | null>(null);
  const { play, overlay } = useTestBadgeGrant();
  const queryClient = useQueryClient();
  const grantOutfit = useGrantTestOutfit();
  const grantCoins = useGrantTestCoins();
  const clearOwned = useClearTestOwned();
  const resetDailyReward = useResetDailyReward();
  const goals = useTestGoals();
  const resetNudges = useResetTestNudges();

  return (
    <>
      <button
        type="button"
        aria-label={isRound ? zhTW.badge.testEarned : undefined}
        onClick={() => setIsOpen(true)}
        className={className}
      >
        {isRound ? (
          <GiftIcon className="size-6" />
        ) : (
          <>
            <GiftIcon className="mx-auto mb-1 size-12" />
            {zhTW.badge.testEarned}
          </>
        )}
      </button>
      <Dialog
        isOpen={isOpen}
        title={copy.title}
        closeLabel={copy.close}
        isStacked
        onClose={() => setIsOpen(false)}
      >
        <Button
          onClick={() => {
            setIsOpen(false);
            play();
          }}
        >
          {copy.badge}
        </Button>
        <Button
          onClick={() => {
            setIsOpen(false);
            // 兩段都重看：首頁這段現在播，運動紀錄那段進去時播
            clearSeenTours();
            setTour({ kind: 'home', index: 0 });
          }}
        >
          {copy.tour}
        </Button>
        <Button
          onClick={() => {
            setIsOpen(false);
            void grantCoins().then(
              () => showToast(copy.coinsGranted),
              () => showToast(copy.testFailed),
            );
          }}
        >
          {copy.coins}
        </Button>
        <Button
          onClick={() => {
            setIsOpen(false);
            showAddToHomeBanner();
          }}
        >
          {copy.addToHome}
        </Button>
        <Button
          onClick={() => {
            setIsOpen(false);
            // 後端隨機送一件還沒擁有的服裝或顏色（只有開發、驗證環境有這支 API）
            void grantOutfit().then(
              (granted) => {
                if (granted) setGrantedOutfit(granted);
                else showToast(copy.outfitNone);
              },
              () => showToast(copy.testFailed),
            );
          }}
        >
          {copy.outfit}
        </Button>
        <Button
          onClick={() => {
            setIsOpen(false);
            void goals.apply().then(
              () => showToast(copy.goalsApplied),
              () => showToast(copy.testFailed),
            );
          }}
        >
          {copy.applyGoals}
        </Button>
        <Button
          onClick={() => {
            setIsOpen(false);
            void simulateNudge();
          }}
        >
          {copy.simulateNudge}
        </Button>
        <Button
          variant="white"
          onClick={() => {
            setIsOpen(false);
            void resetNudges().then(
              () => showToast(copy.nudgesReset),
              () => showToast(copy.testFailed),
            );
          }}
        >
          {copy.resetNudges}
        </Button>
        <Button
          variant="white"
          onClick={() => {
            setIsOpen(false);
            void resetDailyReward().then(
              () => showToast(copy.dailyRewardReset),
              () => showToast(copy.testFailed),
            );
          }}
        >
          {copy.resetDailyReward}
        </Button>
        <Button
          variant="white"
          onClick={() => {
            setIsOpen(false);
            void goals.clear().then(
              () => showToast(copy.goalsCleared),
              () => showToast(copy.testFailed),
            );
          }}
        >
          {copy.clearGoals}
        </Button>
        <Button
          variant="white"
          onClick={() => {
            setIsOpen(false);
            void clearOwned().then(
              () => showToast(copy.cleared),
              () => showToast(copy.testFailed),
            );
          }}
        >
          {copy.clear}
        </Button>
        <Button
          variant="white"
          onClick={() => {
            setIsOpen(false);
            clearSeenTours();
            clearSeenGuides();
            showToast(copy.toursCleared);
          }}
        >
          {copy.clearTours}
        </Button>
        <Button
          variant="white"
          onClick={() => {
            setIsOpen(false);
            // 「獲得徽章」測試給的徽章只存在記憶體，清掉後可以再測一次
            resetNewBadges();
            showToast(copy.badgesCleared);
          }}
        >
          {copy.clearBadges}
        </Button>
        <Button
          variant="white"
          onClick={() => {
            setIsOpen(false);
            // 刪掉後端的徽章紀錄（只有開發、驗證環境有這支 API），再重新讀徽章列表
            void badgeApi.clearMyBadges().then(
              () => {
                void queryClient.invalidateQueries({ queryKey: badgeKeys.all });
                showToast(copy.backendBadgesCleared);
              },
              () => showToast(copy.backendBadgesFailed),
            );
          }}
        >
          {copy.clearBackendBadges}
        </Button>
      </Dialog>
      {overlay}
      {grantedOutfit &&
        createPortal(
          <BadgeEarnedOverlay
            badges={[grantedOutfit]}
            motion="rise"
            placeholder="shirt"
            texts={{ intro: copy.outfitIntro }}
            onClose={() => setGrantedOutfit(null)}
          />,
          document.body,
        )}
    </>
  );
}
