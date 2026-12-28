import { Link } from 'react-router';

import { GiftIcon } from '@/components/icons/GiftIcon';
import { BadgeIcon, type Badge } from '@/features/badge';
import { zhTW } from '@/locales/zh-TW';

const copy = zhTW.workout;

// 多枚徽章像保齡球瓶一樣排：最前面 1 枚，往後一排 2 枚、3 枚
const PIN_SIZE = 68;
const PIN_STEP = 48;
const PIN_RISE = 30;
const MAX_PINS = 6;
// 兩枚時左右各偏移的距離：比一半寬度小很多，兩枚明顯重疊
const PAIR_OFFSET = 8;

function pinPositions(count: number) {
  // 只有兩枚：一枚在左上、一枚在右下（第一枚在前面、右下）
  if (count === 2) {
    return [
      { x: PAIR_OFFSET, row: 0 },
      { x: -PAIR_OFFSET, row: 1 },
    ];
  }
  const positions: { x: number; row: number }[] = [];
  for (let row = 0; positions.length < count; row += 1) {
    const inRow = Math.min(row + 1, count - positions.length);
    for (let index = 0; index < inRow; index += 1) {
      positions.push({ x: (index - (inRow - 1) / 2) * PIN_STEP, row });
    }
  }
  return positions;
}

function Pins({ badges }: { badges: Badge[] }) {
  const pins = badges.slice(0, MAX_PINS);
  const positions = pinPositions(pins.length);
  const left = Math.min(...positions.map((pin) => pin.x));
  const width = Math.max(...positions.map((pin) => pin.x)) - left + PIN_SIZE;
  const rows = positions[positions.length - 1].row;

  return (
    <div
      className="relative shrink-0" // 徽章圖寬高比 600:550，容器高度照圖的實際高度算，文字才會對齊徽章的視覺中心
      style={{ width, height: (PIN_SIZE * 550) / 600 + rows * PIN_RISE }}
    >
      {pins.map((badge, index) => (
        <span
          key={badge.id}
          className="absolute"
          style={{
            left: positions[index].x - left,
            top: (rows - positions[index].row) * PIN_RISE,
            width: PIN_SIZE,
            zIndex: pins.length - index,
          }}
        >
          <BadgeIcon
            src={badge.iconUrl}
            isEarned
            className="block w-full drop-shadow-[0_4px_6px_rgb(10_63_119/0.35)]"
          />
          {/* 後面幾枚蓋一層 10% 的白（照徽章外形裁切），凸顯最前面那一枚 */}
          {index > 0 && (
            <span
              data-testid="pin-veil"
              aria-hidden="true"
              className="absolute inset-0 bg-surface/10 mask-contain mask-center mask-no-repeat"
              style={{ maskImage: `url("${badge.iconUrl}")` }}
            />
          )}
        </span>
      ))}
    </div>
  );
}

// 結算頁的「新徽章」：一枚時顯示名稱與取得條件；多枚時顯示數量與各枚名稱
export function EarnedBadges({ badges, className }: { badges: Badge[]; className: string }) {
  if (badges.length === 0) return null;
  const [first] = badges;
  const isSingle = badges.length === 1;

  return (
    <section className={className}>
      <h2 className="flex items-center gap-2 text-button">
        <GiftIcon className="size-6 text-error night:text-white [&_rect]:fill-yellow" />
        {copy.newBadge}
      </h2>
      {/* 徽章與文字同一行：文字放在徽章圖片以外剩下的空白處，水平與垂直都置中 */}
      <div className="mt-4 flex items-center gap-4">
        {isSingle ? (
          <BadgeIcon
            src={first.iconUrl}
            isEarned
            className="w-24 drop-shadow-[0_4px_6px_rgb(10_63_119/0.35)]"
          />
        ) : (
          <Pins badges={badges} />
        )}
        <div className="flex min-w-0 flex-1 flex-col items-center justify-center self-stretch text-center">
          <p className="text-title">{isSingle ? first.name : copy.badgeCount(badges.length)}</p>
          <p className="text-caption text-muted">
            {isSingle ? first.description : badges.map((badge) => badge.name).join('、')}
          </p>
          <Link
            to="/badges"
            data-sfx="button"
            className="focus-ring press-bounce mt-2 inline-flex h-8.5 w-fit items-center rounded-full border-2 border-primary bg-lime px-6 text-small font-bold"
          >
            {copy.viewBadge}
          </Link>
        </div>
      </div>
    </section>
  );
}
