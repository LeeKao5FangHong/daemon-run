import type { ReactNode } from 'react';

type WrapRowProps = {
  className?: string;
  // 最左邊（例如星星）
  leading?: ReactNode;
  // 頭像與名稱
  main: ReactNode;
  // 上線標籤
  lastSeen: ReactNode;
  // 催運動
  nudge: ReactNode;
  // 更多
  more: ReactNode;
};

// 好友列表一列、好友詳情標題列共用的版面。
// 電腦版：一直線，順序是 名稱、上線標籤、催運動、更多。
// 手機版：第一行是「名稱＋（上線標籤＋更多）」，標籤與更多為一組、固定在卡片右上；
//   催運動單獨一行放在最下面，撐滿名稱到更多鈕的寬度。名稱太長時最多兩行，並與更多那一列垂直置中。
export function WrapRow({ className = '', leading, main, lastSeen, nudge, more }: WrapRowProps) {
  return (
    <div className={`flex items-center max-lg:flex-wrap ${className}`}>
      {leading}
      <div className="flex min-w-0 flex-1 items-center max-lg:order-1">{main}</div>
      <div className="flex shrink-0 items-center max-lg:order-2">{lastSeen}</div>
      {/* 手機版：撐滿一整行；有星星時左邊讓出星星的寬度，從名稱（頭像）左邊開始到更多鈕右邊 */}
      <div
        className={`flex shrink-0 justify-end max-lg:order-4 max-lg:mt-1 max-lg:w-full ${leading ? 'max-lg:pl-11' : ''}`}
      >
        {nudge}
      </div>
      <div className="flex shrink-0 items-center max-lg:order-3">{more}</div>
    </div>
  );
}
