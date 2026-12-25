import unknownIcon from '@/assets/badges/badge-unknown.svg';

import { useBadges } from '../hooks/useBadges';
import { BadgeIcon } from './BadgeIcon';

type BadgeNotificationImageProps = {
  iconUrl?: string | undefined;
  // 沒有圖的舊通知：內文「你獲得了「名稱」、「名稱」」的第一個名稱，用來到徽章清單找圖
  body?: string;
  className: string;
};

const FIRST_NAME = /「([^」]+)」/;

// 通知左側的徽章圖：通知有記圖就用，舊通知用內文裡的徽章名稱找圖
export function BadgeNotificationImage({ iconUrl, body, className }: BadgeNotificationImageProps) {
  const { data } = useBadges({});
  const name = body?.match(FIRST_NAME)?.[1];
  const found = iconUrl ?? data?.items.find((badge) => badge.name === name)?.iconUrl;
  return <BadgeIcon src={found ?? unknownIcon} isEarned className={className} />;
}
