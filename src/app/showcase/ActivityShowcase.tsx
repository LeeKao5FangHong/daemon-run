import { ActivityTag } from '@/components/ActivityTag';
import { StatGroup } from '@/components/StatGroup';
import { StatusIcon } from '@/components/StatusIcon';
import { zhTW } from '@/locales/zh-TW';

import { ShowcaseSection } from './ShowcaseSection';

const TYPES = ['walk', 'run', 'ride'] as const;
const TONES = ['warning', 'delete', 'success', 'error'] as const;

export function ActivityShowcase() {
  const text = zhTW.showcase.stat;

  return (
    <ShowcaseSection title={zhTW.showcase.sections.activity}>
      <div className="flex flex-wrap gap-3">
        {TYPES.map((type) => (
          <ActivityTag key={type} type={type} />
        ))}
      </div>
      <StatGroup
        stats={[
          { label: text.distance, value: '5.20', unit: 'km' },
          { label: text.time, kind: 'time', value: '00:32:10' },
          { label: text.calories, kind: 'calories', value: null, unit: text.kcal },
        ]}
      />
      {/* 內容太長塞不下時分成多張卡 */}
      <StatGroup
        stats={[
          { label: text.distance, value: '1,234.56', unit: 'km' },
          { label: text.time, kind: 'time', value: '123:45:10' },
          { label: text.calories, kind: 'calories', value: '98,765', unit: text.kcal },
        ]}
      />
      {/* 只有一項時卡片寬度跟著內容 */}
      <StatGroup stats={[{ label: text.distance, value: '5.20', unit: 'km' }]} />
      <StatGroup
        stats={[{ label: text.calories, kind: 'calories', value: '320', unit: text.kcal }]}
      />
      <div className="flex gap-3">
        {TONES.map((tone) => (
          <StatusIcon key={tone} tone={tone} />
        ))}
      </div>
    </ShowcaseSection>
  );
}
