import { useState } from 'react';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { GiftIcon } from '@/components/icons/GiftIcon';
import { useTestBadgeGrant } from '@/features/badge';
import { zhTW } from '@/locales/zh-TW';

const copy = zhTW.home.testDialog;

// 暫時：首頁捷徑裡的「測試」鈕，模擬「獲得徽章」的動畫。
// 原本的「獲得服裝」「清除已擁有」在角色系統接上後端（#142）時移除，服裝改由購買或達成條件取得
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
      </Dialog>
      {overlay}
    </>
  );
}
