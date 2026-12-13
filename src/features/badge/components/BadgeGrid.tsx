import type { Badge } from '../types';
import { BadgeCard } from './BadgeCard';
import type { BadgeViewMode } from './BadgeViewToggle';

type BadgeGridProps = {
  label: string;
  badges: Badge[];
  onSelect: (badge: Badge) => void;
  viewMode: BadgeViewMode;
  // 還沒看過的新徽章，卡片帶 NEW
  newIds?: ReadonlySet<string>;
};

// 圖鑑一列能放幾張就放幾張（手機最小 104 px，640 px 起最小 144 px），
// 剩下的寬度平均分給卡片，整排與清單卡片同寬；
// 清單手機一列一張，768 px 起兩張
export function BadgeGrid({ label, badges, onSelect, viewMode, newIds }: BadgeGridProps) {
  return (
    <ul
      aria-label={label}
      className={
        viewMode === 'grid'
          ? 'grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(9rem,1fr))]'
          : 'flex flex-col gap-3 md:grid md:grid-cols-2'
      }
    >
      {badges.map((badge) => (
        <li key={badge.id} className="min-w-0">
          <BadgeCard
            badge={badge}
            onSelect={onSelect}
            layout={viewMode}
            isNew={newIds?.has(badge.id)}
          />
        </li>
      ))}
    </ul>
  );
}
