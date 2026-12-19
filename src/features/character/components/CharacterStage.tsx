import { Mascot } from '@/components/Mascot';
import type { MascotLook } from '@/components/mascotLook';
import { dayPeriod, PeriodScenery } from '@/features/record';
import { useState, type ReactNode } from 'react';

type CharacterStageProps = {
  // 沒給就用目前登入者的造型（Context）
  look?: MascotLook;
  className?: string;
  mascotClassName?: string;
  // 疊在場景下方（人物腳下）的內容，例如試穿中的物品名稱
  children?: ReactNode;
};

// 角色站在健走場景上（我的角色、角色衣櫃共用）；地板與花叢不動，地板比計時頁低 25 px、山不動
export function CharacterStage({
  look,
  className = 'h-72',
  mascotClassName = 'h-44',
  children,
}: CharacterStageProps) {
  const [now] = useState(Date.now);
  return (
    <div
      data-testid="character-stage"
      className={`relative flex w-full justify-center overflow-hidden rounded-card border-2 border-primary ${className}`}
    >
      <div aria-hidden="true" className="absolute inset-0">
        <PeriodScenery
          period={dayPeriod(now)}
          activityType="walk"
          isBushStill
          floorDrop={25}
          // 手機、平板版的山與地板維持 390 px 手機上的大小，置中，任何寬度都不縮放
          sceneWidth={358}
          floorClass="scale-[1.75] lg:scale-[1.8]"
        />
      </div>
      <Mascot
        look={look}
        className={`relative z-10 mt-auto mb-[calc(3rem+15px)] ${mascotClassName}`}
      />
      {children}
    </div>
  );
}
