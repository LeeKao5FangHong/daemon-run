import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AlertIcon } from './AlertIcon';
import { BackIcon } from './BackIcon';
import { BellIcon } from './BellIcon';
import { MusicNoteIcon } from './MusicNoteIcon';
import { MusicOffIcon } from './MusicOffIcon';
import { CalendarIcon } from './CalendarIcon';
import { CaloriesIcon } from './CaloriesIcon';
import { CheckIcon } from './CheckIcon';
import { ChevronDownIcon } from './ChevronDownIcon';
import { CloseIcon } from './CloseIcon';
import { DiamondIcon } from './DiamondIcon';
import { PuzzleIcon } from './PuzzleIcon';
import { DistanceIcon } from './DistanceIcon';
import { EyeIcon } from './EyeIcon';
import { FilterIcon } from './FilterIcon';
import { GiftIcon } from './GiftIcon';
import { GpsIcon } from './GpsIcon';
import { LocationPinIcon } from './LocationPinIcon';
import { ShieldIcon } from './ShieldIcon';
import { GridIcon } from './GridIcon';
import { HomeIcon } from './HomeIcon';
import { InfoIcon } from './InfoIcon';
import { MenuIcon } from './MenuIcon';
import { MoodHappyIcon } from './MoodHappyIcon';
import { MoodOkIcon } from './MoodOkIcon';
import { MoodSadIcon } from './MoodSadIcon';
import { WalkIcon } from './WalkIcon';
import { RunIcon } from './RunIcon';
import { RideIcon } from './RideIcon';
import { EyeOffIcon } from './EyeOffIcon';
import { PaceIcon } from './PaceIcon';
import { LockIcon } from './LockIcon';
import { MailIcon } from './MailIcon';
import { PasswordLockIcon } from './PasswordLockIcon';
import { RibbonIcon } from './RibbonIcon';
import { SkipToLastIcon } from './SkipToLastIcon';
import { SearchIcon } from './SearchIcon';
import { SettingsIcon } from './SettingsIcon';
import { ShareIcon } from './ShareIcon';
import { SortIcon } from './SortIcon';
import { ArrowDownIcon } from './ArrowDownIcon';
import { StopIcon } from './StopIcon';
import { TimeIcon } from './TimeIcon';
import { TrashIcon } from './TrashIcon';

const ICONS = [
  AlertIcon,
  BackIcon,
  CalendarIcon,
  CaloriesIcon,
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  DistanceIcon,
  EyeIcon,
  FilterIcon,
  GiftIcon,
  GpsIcon,
  LocationPinIcon,
  ShieldIcon,
  GridIcon,
  InfoIcon,
  MenuIcon,
  PaceIcon,
  SearchIcon,
  SortIcon,
  ArrowDownIcon,
  StopIcon,
  TimeIcon,
  TrashIcon,
  MoodHappyIcon,
  MoodOkIcon,
  MoodSadIcon,
  WalkIcon,
  RunIcon,
  RideIcon,
  EyeOffIcon,
  BellIcon,
  MusicNoteIcon,
  MusicOffIcon,
  ShareIcon,
  HomeIcon,
  DiamondIcon,
  PuzzleIcon,
  RibbonIcon,
  SkipToLastIcon,
  LockIcon,
  MailIcon,
  PasswordLockIcon,
  SettingsIcon,
];

describe('圖示元件', () => {
  it.each(ICONS)('%o 預設是裝飾圖示，顏色跟著文字色（NFR-COM-06）', (IconComponent) => {
    const { container } = render(<IconComponent />);
    const svg = container.querySelector('svg');

    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveClass('size-6');
    expect(container.innerHTML).toContain('currentColor');
    expect(container.innerHTML).not.toMatch(/#[0-9a-f]{6}/i);
  });

  it('可以指定大小與顏色 class', () => {
    const { container } = render(<CheckIcon className="size-4 text-error" />);

    expect(container.querySelector('svg')).toHaveClass('size-4', 'text-error');
  });

  it.each([
    [MoodHappyIcon, 'fill-lime'],
    [MoodOkIcon, 'fill-sky'],
    [MoodSadIcon, 'fill-pink'],
  ])('心情圖示 %o 用設計變數當底色', (MoodIcon, className) => {
    const { container } = render(<MoodIcon />);

    expect(container.querySelector('circle')).toHaveClass(className);
  });
});
