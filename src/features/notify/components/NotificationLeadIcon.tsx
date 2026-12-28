import { use } from 'react';

import { NotificationVisualsContext } from '@/components/notificationVisuals';
import { AlertIcon } from '@/components/icons/AlertIcon';
import { BellIcon } from '@/components/icons/BellIcon';
import { ComputerIcon } from '@/components/icons/ComputerIcon';
import { DumbbellIcon } from '@/components/icons/DumbbellIcon';
import { NewspaperIcon } from '@/components/icons/NewspaperIcon';
import { PencilIcon } from '@/components/icons/PencilIcon';
import { PhoneIcon } from '@/components/icons/PhoneIcon';
import { TrophyIcon } from '@/components/icons/TrophyIcon';
import { UserIcon } from '@/components/icons/UserIcon';
import type { Notification } from '@/types/api/notifications';

const ICON = 'size-7';

// 舊通知沒有 icon 資料時，帳號安全通知從標題與內文判斷（文字見 _shared/email/accountSecurityContent.ts）
function inferredIcon({ type, title, body }: Notification): Notification['icon'] {
  if (type !== 'account_security') return null;
  if (title === '新裝置登入') {
    return { kind: 'device', device: /iPhone|iPad|iPod|Android/.test(body) ? 'mobile' : 'desktop' };
  }
  if (title === '密碼已變更') return { kind: 'password' };
  return null;
}
const DEFAULT_LOOK = {
  colorId: 'default',
  faceId: null,
  hatId: null,
  accessoryId: null,
  sockId: null,
  specialId: null,
};

// 通知左側的圖示：後端給的 icon 資料優先（好友頭像、徽章圖、裝置種類、密碼變更），
// 沒有時依通知類型顯示預設圖示。圖示只是輔助，意思由標題與內文表達（NFR-COM-06）
export function NotificationLeadIcon({ notification }: { notification: Notification }) {
  const { type } = notification;
  const icon = notification.icon ?? inferredIcon(notification);
  const visuals = use(NotificationVisualsContext);
  let content;
  let name: string;
  if (icon?.kind === 'friend' && visuals) {
    content = visuals.friendAvatar(icon.friendId, icon.look, notification.body);
    name = 'friend';
  } else if ((icon?.kind === 'badge' || type === 'badge_earned') && visuals) {
    content = visuals.badgeImage(
      icon?.kind === 'badge' ? icon.iconUrl : undefined,
      notification.body,
    );
    name = 'badge';
  } else if (icon?.kind === 'device') {
    content =
      icon.device === 'mobile' ? <PhoneIcon className={ICON} /> : <ComputerIcon className={ICON} />;
    name = icon.device;
  } else if (icon?.kind === 'password') {
    content = <PencilIcon className={ICON} />;
    name = 'password';
  } else if (type === 'personal_record') {
    content = <TrophyIcon className={ICON} />;
    name = 'personal_record';
  } else if (type === 'weekly_summary') {
    content = <NewspaperIcon className={ICON} />;
    name = 'weekly_summary';
  } else if (type === 'workout_reminder') {
    content = <DumbbellIcon className={ICON} />;
    name = 'workout_reminder';
  } else if (type === 'friend_request' || type === 'friend_nudge') {
    // 舊通知沒有造型資料：用預設造型的頭像，沒提供畫法時才退回人形圖示
    content = visuals ? (
      visuals.friendAvatar(undefined, DEFAULT_LOOK, notification.body)
    ) : (
      <UserIcon className={ICON} />
    );
    name = 'friend-default';
  } else if (type === 'account_security') {
    content = <AlertIcon className={ICON} />;
    name = 'account_security';
  } else {
    content = <BellIcon className={ICON} />;
    name = 'default';
  }
  return (
    <span
      data-icon={name}
      aria-hidden="true"
      className="flex size-10 shrink-0 items-center justify-center text-primary"
    >
      {content}
    </span>
  );
}
