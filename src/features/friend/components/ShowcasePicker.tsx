import { useCallback, useRef, useState } from 'react';

import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { BackIcon } from '@/components/icons/BackIcon';
import { SortIcon } from '@/components/icons/SortIcon';
import { Dialog } from '@/components/Dialog';
import { CheckIcon } from '@/components/icons/CheckIcon';
import { SearchIcon } from '@/components/icons/SearchIcon';
import { SegmentedControl } from '@/components/SegmentedControl';
import { TextField } from '@/components/TextField';
import { BadgeIcon, useBadges } from '@/features/badge';
import { zhTW } from '@/locales/zh-TW';
import { MAX_SHOWCASE_BADGES, type ProfileDisplay } from '@/types/api/friends';
import type { BadgeCategory } from '@/types/enums';

import { useSaveMyDisplay } from '../hooks/useFriends';
import { FloatingMenu } from './FloatingMenu';

const text = zhTW.friend.status;
const badgeText = zhTW.badge;

type CategoryFilter = 'all' | BadgeCategory;
type Sort = 'recent' | 'name';

const FILTER_OPTIONS: { value: CategoryFilter; label: string }[] = [
  { value: 'all', label: badgeText.all },
  { value: 'count', label: badgeText.category.count },
  { value: 'streak', label: badgeText.category.streak },
  { value: 'limited', label: badgeText.category.limited },
];
const SORT_OPTIONS: { value: Sort; label: string }[] = [
  { value: 'recent', label: text.showcaseSorts.recent },
  { value: 'name', label: text.showcaseSorts.name },
];

type ShowcasePickerProps = {
  display: ProfileDisplay;
  onClose: () => void;
};

// 選擇要展示的徽章：只能選已取得的，至多 5 枚，依選取順序排；按「儲存」才生效
export function ShowcasePicker({ display, onClose }: ShowcasePickerProps) {
  const badges = useBadges({}).data?.items;
  const save = useSaveMyDisplay();
  const [picked, setPicked] = useState<string[]>(display.showcaseBadgeIds);
  // 只算已取得的徽章：舊資料裡沒取得（或已不存在）的徽章不佔名額，也不會被存回去
  const earnedIds = new Set(
    (badges ?? []).filter((badge) => badge.earnedAt !== null).map((badge) => badge.id),
  );
  const selected = picked.filter((id) => earnedIds.has(id)).slice(0, MAX_SHOWCASE_BADGES);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [sort, setSort] = useState<Sort>('recent');
  const [isSortOpen, setIsSortOpen] = useState(false);
  const sortButtonRef = useRef<HTMLButtonElement>(null);
  const closeSort = useCallback(() => setIsSortOpen(false), []);
  // 只列已取得的徽章；可搜尋名稱、依類型篩選、換排列方式
  const keyword = query.trim().toLowerCase();
  const earned = (badges ?? [])
    .filter((badge) => badge.earnedAt !== null)
    .filter((badge) => category === 'all' || badge.category === category)
    .filter((badge) => keyword === '' || badge.name.toLowerCase().includes(keyword))
    .sort((a, b) =>
      sort === 'name'
        ? a.name.localeCompare(b.name, 'zh-Hant')
        : (b.earnedAt ?? 0) - (a.earnedAt ?? 0),
    );

  function toggle(id: string) {
    setPicked(
      selected.includes(id)
        ? selected.filter((entry) => entry !== id)
        : selected.length >= MAX_SHOWCASE_BADGES
          ? selected
          : [...selected, id],
    );
  }

  return (
    <Dialog
      isOpen
      closeLabel={zhTW.friend.closeDialog}
      widthClass="w-[34rem]"
      // 標題和左上返回、右上 X 同一條水平線（按鈕高 44、距上緣 8，中心在 30px；視窗上內距 24）
      title={
        <span className="-mt-4 flex h-11 items-center justify-center">{text.showcaseLabel}</span>
      }
      onClose={onClose}
      description={
        <div className="flex w-full flex-col gap-2">
          {/* 左上角返回（關閉視窗，不儲存） */}
          <IconButton
            isQuiet
            aria-label={zhTW.nav.back}
            onClick={onClose}
            className="absolute top-2 left-2"
          >
            <BackIcon />
          </IconButton>
          <p className="text-small text-muted">
            {text.showcaseHint(selected.length, MAX_SHOWCASE_BADGES)}
          </p>
          <div className="flex items-end gap-2">
            <TextField
              label={text.showcaseSearch}
              hideLabel
              type="search"
              startIcon={<SearchIcon className="size-6" />}
              value={query}
              placeholder={badgeText.searchPlaceholder}
              className="max-w-none flex-1"
              onChange={(event) => setQuery(event.target.value)}
            />
            {/* 排列方式：下拉選單，在搜尋列右邊 */}
            <div className="relative">
              <Button
                ref={sortButtonRef}
                type="button"
                variant="white"
                size="pill"
                className="h-13! gap-2 text-body!"
                aria-haspopup="menu"
                aria-expanded={isSortOpen}
                aria-label={text.showcaseSort}
                onClick={() => setIsSortOpen(!isSortOpen)}
              >
                <SortIcon className="size-7" />
                {text.showcaseSorts[sort]}
              </Button>
              {isSortOpen && (
                <FloatingMenu
                  label={text.showcaseSort}
                  anchorRef={sortButtonRef}
                  onClose={closeSort}
                >
                  {SORT_OPTIONS.map((option) => (
                    <li key={option.value} role="none">
                      <button
                        type="button"
                        role="menuitemradio"
                        aria-checked={sort === option.value}
                        className={`focus-ring w-full cursor-pointer rounded-input px-3 py-2 text-left text-[1.125rem] leading-[1.4] hover:bg-surface-hover ${sort === option.value ? 'font-bold' : ''}`}
                        onClick={() => {
                          setSort(option.value);
                          setIsSortOpen(false);
                        }}
                      >
                        {option.label}
                      </button>
                    </li>
                  ))}
                </FloatingMenu>
              )}
            </div>
          </div>
          <SegmentedControl
            label={text.showcaseFilter}
            options={FILTER_OPTIONS}
            value={category}
            onChange={setCategory}
            isCompact
          />
          {earned.length === 0 ? (
            <p className="text-small text-muted">
              {(badges ?? []).some((badge) => badge.earnedAt !== null)
                ? text.showcaseNoMatch
                : text.showcaseNone}
            </p>
          ) : (
            <ul className="grid max-h-72 grid-cols-4 gap-2 overflow-y-auto">
              {earned.map((badge) => {
                const isOn = selected.includes(badge.id);
                const isFull = !isOn && selected.length >= MAX_SHOWCASE_BADGES;
                return (
                  <li key={badge.id}>
                    <button
                      type="button"
                      aria-pressed={isOn}
                      aria-label={text.showcasePick(badge.name)}
                      disabled={isFull}
                      onClick={() => toggle(badge.id)}
                      className={`focus-ring relative flex w-full cursor-pointer flex-col items-center gap-1 rounded-card border-2 p-1 disabled:cursor-default disabled:opacity-40 ${isOn ? 'border-primary bg-surface' : 'border-line'}`}
                    >
                      {/* 選中的徽章右上角有勾勾（和衣櫃選中衣服的勾勾同一個） */}
                      {isOn && <CheckIcon className="absolute top-1 right-1 size-5" />}
                      <BadgeIcon src={badge.iconUrl} isEarned className="w-full" />
                      <span className="w-full truncate text-[0.7rem] leading-tight font-bold">
                        {badge.name}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      }
    >
      <Button type="button" variant="white" size="dialog" onClick={onClose}>
        {text.cancel}
      </Button>
      <Button
        type="button"
        variant="primary"
        size="dialog"
        disabled={save.isPending}
        onClick={() =>
          save.mutate({ ...display, showcaseBadgeIds: selected }, { onSuccess: onClose })
        }
      >
        {text.save}
      </Button>
    </Dialog>
  );
}
