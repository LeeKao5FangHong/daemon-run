import { Link } from 'react-router';

import { Card } from '@/components/Card';
import { ChevronRightIcon } from '@/components/icons/ChevronRightIcon';
import { PREFERENCES_PATH } from '@/features/user/authRoutes';
import { zhTW } from '@/locales/zh-TW';

const LINKS = [{ to: PREFERENCES_PATH, label: zhTW.user.preferences.title }];

// 個人資料頁下方的其他設定入口。規格與設計稿沒有寫偏好設定的入口，暫定放這裡
export function SettingsLinks() {
  return (
    <Card className="max-w-none">
      <nav aria-label={zhTW.user.profile.moreSettings}>
        <ul className="flex flex-col">
          {LINKS.map(({ to, label }) => (
            <li key={to}>
              <Link
                to={to}
                className="focus-ring flex h-12 items-center justify-between rounded-input px-2 text-body font-bold text-primary hover:bg-surface-hover"
              >
                {label}
                <ChevronRightIcon className="size-5" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </Card>
  );
}
