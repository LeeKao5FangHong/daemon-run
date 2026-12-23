import { useState } from 'react';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { GiftIcon } from '@/components/icons/GiftIcon';
import { resetNewBadges, useTestBadgeGrant } from '@/features/badge';
import { clearDailyGoalCycles, clearWeeklyGoalCycles, useProfile } from '@/features/user';
import { clearSeenGuides } from '@/lib/entryGuideStore';
import { showToast } from '@/lib/toastStore';
import { clearSeenTours, setTour } from '@/lib/tourStore';
import { zhTW } from '@/locales/zh-TW';

const copy = zhTW.home.testDialog;

// 暫時：首頁捷徑裡的「測試」鈕，模擬「獲得徽章」的動畫。
// 原本的「獲得服裝」「清除已擁有」「重置今日獎勵領取」只對前端範例資料有效，角色系統接上後端（#142）時移除
export function HomeTestButton({
  className,
  isRound = false,
}: {
  className: string;
  // 手機版左上角的圓形圖示鈕（和通知鈕同樣式）
  isRound?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const { play, overlay } = useTestBadgeGrant();
  const { updateProfile } = useProfile();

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
        description={copy.description}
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
            clearDailyGoalCycles();
            clearWeeklyGoalCycles();
            // 每日目標的值存在個人資料，一起清成未設定，下次設定才算第一次
            void updateProfile({ dailyGoalMinutes: null }).then(
              () => showToast(copy.goalCyclesCleared),
              () => showToast(copy.goalCyclesFailed),
            );
          }}
        >
          {copy.clearGoalCycles}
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
      </Dialog>
      {overlay}
    </>
  );
}
