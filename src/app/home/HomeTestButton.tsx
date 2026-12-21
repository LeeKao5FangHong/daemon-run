import { useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { GiftIcon } from '@/components/icons/GiftIcon';
import { BadgeEarnedOverlay, useTestBadgeGrant, type OverlayItem } from '@/features/badge';
import { useClearTestOwned, useGrantTestOutfit } from '@/features/character';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

const copy = zhTW.home.testDialog;

// 暫時：首頁捷徑裡的「測試」鈕。按下後選要模擬「獲得徽章」或「獲得服裝」；
// 獲得動畫接上紀錄結果畫面、後端（#142）完成後移除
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
  const grantOutfit = useGrantTestOutfit();
  const clearOwned = useClearTestOwned();
  const [outfit, setOutfit] = useState<OverlayItem[] | null>(null);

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
            void grantOutfit().then((granted) => {
              if (granted) setOutfit([granted]);
              else showToast(copy.outfitNone);
            });
          }}
        >
          {copy.outfit}
        </Button>
        <Button
          variant="white"
          onClick={() => {
            setIsOpen(false);
            void clearOwned().then(() => showToast(copy.cleared));
          }}
        >
          {copy.clear}
        </Button>
      </Dialog>
      {overlay}
      {/* 放到 body 底下，才會蓋住頁首的通知與選單鈕（同徽章動畫） */}
      {outfit &&
        createPortal(
          <BadgeEarnedOverlay
            badges={outfit}
            texts={copy.outfitOverlay}
            motion="rise"
            // 服裝不是徽章，沒有徽章音效
            hasSound={false}
            onClose={() => setOutfit(null)}
          />,
          document.body,
        )}
    </>
  );
}
