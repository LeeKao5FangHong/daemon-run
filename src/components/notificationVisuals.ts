import { createContext, type ReactNode } from 'react';

import type { FriendLook } from '@/types/api/friends';

// 通知左側要畫好友頭像與徽章圖，這兩個畫法在好友、徽章模組裡；通知模組不能直接引用（會形成循環），
// 所以由版面提供。沒有提供時（單獨測試通知頁）退回類型的預設圖示
export type NotificationVisuals = {
  // body：舊通知沒有好友 id 時，用內文開頭的好友名稱去好友清單找人
  friendAvatar: (friendId: string | undefined, look: FriendLook, body?: string) => ReactNode;
  // 舊通知沒有圖：用內文的徽章名稱到徽章清單找
  badgeImage: (iconUrl: string | undefined, body?: string) => ReactNode;
};

export const NotificationVisualsContext = createContext<NotificationVisuals | undefined>(undefined);
