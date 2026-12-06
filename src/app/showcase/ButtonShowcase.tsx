import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { CloseIcon } from '@/components/icons/CloseIcon';
import { SearchIcon } from '@/components/icons/SearchIcon';
import { NotificationLink } from '@/components/NotificationLink';
import { zhTW } from '@/locales/zh-TW';

import { ShowcaseSection } from './ShowcaseSection';

const VARIANTS = ['primary', 'secondary', 'sky', 'white', 'danger', 'alert'] as const;
const SIZES = ['xl', 'l', 'dialog', 'block', 'pill'] as const;

export function ButtonShowcase() {
  const text = zhTW.showcase.button;

  return (
    <ShowcaseSection title={zhTW.showcase.sections.button}>
      <div className="flex flex-wrap items-center gap-3">
        {VARIANTS.map((variant) => (
          <Button key={variant} variant={variant} size="l">
            {text[variant]}
          </Button>
        ))}
        <Button size="l" disabled>
          {text.disabled}
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {SIZES.map((size) => (
          <Button key={size} size={size}>
            {size}
          </Button>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <IconButton aria-label={zhTW.nav.closeMenu}>
          <CloseIcon />
        </IconButton>
        <IconButton aria-label={text.disabled} disabled>
          <SearchIcon />
        </IconButton>
        <NotificationLink to="/notifications" unreadCount={0} />
        <NotificationLink to="/notifications" unreadCount={3} />
        <NotificationLink to="/notifications" unreadCount={120} />
      </div>
    </ShowcaseSection>
  );
}
