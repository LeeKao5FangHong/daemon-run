import { useNavigate } from 'react-router';

import mascot from '@/assets/mascot/mascot-char.svg';
import { EmptyState } from '@/components/EmptyState';
import { zhTW } from '@/locales/zh-TW';

type HistoryEmptyProps = {
  // 有篩選類型或標籤
  isFiltered: boolean;
  // 目前套用的搜尋文字
  keyword: string;
  onClearFilters: () => void;
  // 最近刪除：沒有紀錄時不提供新增
  isDeletedView?: boolean;
};

export function HistoryEmpty({
  isFiltered,
  keyword,
  onClearFilters,
  isDeletedView = false,
}: HistoryEmptyProps) {
  const navigate = useNavigate();

  if (isFiltered) {
    return (
      <EmptyState
        icon={<img src={mascot} alt="" className="h-40" />}
        title={zhTW.history.noResultTitle(keyword)}
        description={zhTW.history.noResultDescription}
        actionLabel={zhTW.history.clearFilters}
        actionVariant="white"
        onAction={onClearFilters}
      />
    );
  }

  if (isDeletedView) {
    return (
      <EmptyState
        title={zhTW.history.deletedEmptyTitle}
        description={zhTW.history.deletedEmptyDescription}
      />
    );
  }

  return (
    <EmptyState
      title={zhTW.history.emptyTitle}
      description={zhTW.history.emptyDescription}
      actionLabel={zhTW.history.add}
      onAction={() => void navigate('/record/new')}
    />
  );
}
