import { createContext } from 'react';

import type { EntryGuideText } from './EntryGuide';

// 桌機版「最近刪除」按鈕旁的提示：由版面決定要不要顯示，運動紀錄列表畫在按鈕旁
export const RecentlyDeletedHintContext = createContext<
  (EntryGuideText & { onDismiss: () => void }) | null
>(null);
