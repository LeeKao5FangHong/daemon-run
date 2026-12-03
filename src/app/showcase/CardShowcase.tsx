import { Card } from '@/components/Card';
import { zhTW } from '@/locales/zh-TW';

import { ShowcaseSection } from './ShowcaseSection';

// 展示用，按下後不做任何事
const handleClick = () => {};

export function CardShowcase() {
  const text = zhTW.showcase.card;

  return (
    <ShowcaseSection title={zhTW.showcase.sections.card}>
      <Card>{text.basic}</Card>
      <Card onClick={handleClick}>{text.clickable}</Card>
      <Card onClick={handleClick} disabled>
        {text.disabled}
      </Card>
      <Card onClick={handleClick} error={text.error}>
        {text.clickable}
      </Card>
    </ShowcaseSection>
  );
}
