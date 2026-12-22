import { AlertIcon } from '@/components/icons/AlertIcon';
import { ArrowDownIcon } from '@/components/icons/ArrowDownIcon';
import { BackIcon } from '@/components/icons/BackIcon';
import { BellIcon } from '@/components/icons/BellIcon';
import { CalendarIcon } from '@/components/icons/CalendarIcon';
import { CaloriesIcon } from '@/components/icons/CaloriesIcon';
import { CheckIcon } from '@/components/icons/CheckIcon';
import { ChevronDownIcon } from '@/components/icons/ChevronDownIcon';
import { CloseIcon } from '@/components/icons/CloseIcon';
import { DiamondIcon } from '@/components/icons/DiamondIcon';
import { PuzzleIcon } from '@/components/icons/PuzzleIcon';
import { DistanceIcon } from '@/components/icons/DistanceIcon';
import { EyeIcon } from '@/components/icons/EyeIcon';
import { EyeOffIcon } from '@/components/icons/EyeOffIcon';
import { FilterIcon } from '@/components/icons/FilterIcon';
import { GiftIcon } from '@/components/icons/GiftIcon';
import { GpsIcon } from '@/components/icons/GpsIcon';
import { LocationPinIcon } from '@/components/icons/LocationPinIcon';
import { ShieldIcon } from '@/components/icons/ShieldIcon';
import { GridIcon } from '@/components/icons/GridIcon';
import { InfoIcon } from '@/components/icons/InfoIcon';
import { MenuIcon } from '@/components/icons/MenuIcon';
import { MoodHappyIcon } from '@/components/icons/MoodHappyIcon';
import { MoodOkIcon } from '@/components/icons/MoodOkIcon';
import { MoodSadIcon } from '@/components/icons/MoodSadIcon';
import { MusicNoteIcon } from '@/components/icons/MusicNoteIcon';
import { MusicOffIcon } from '@/components/icons/MusicOffIcon';
import { PaceIcon } from '@/components/icons/PaceIcon';
import { RideIcon } from '@/components/icons/RideIcon';
import { RunIcon } from '@/components/icons/RunIcon';
import { RibbonIcon } from '@/components/icons/RibbonIcon';
import { SearchIcon } from '@/components/icons/SearchIcon';
import { SettingsIcon } from '@/components/icons/SettingsIcon';
import { ShareIcon } from '@/components/icons/ShareIcon';
import { SortIcon } from '@/components/icons/SortIcon';
import { StopIcon } from '@/components/icons/StopIcon';
import { TimeIcon } from '@/components/icons/TimeIcon';
import { TrashIcon } from '@/components/icons/TrashIcon';
import { WalkIcon } from '@/components/icons/WalkIcon';
import { zhTW } from '@/locales/zh-TW';

import { ShowcaseSection } from './ShowcaseSection';

const ICONS = {
  AlertIcon,
  ArrowDownIcon,
  BackIcon,
  BellIcon,
  CalendarIcon,
  CaloriesIcon,
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  DiamondIcon,
  PuzzleIcon,
  DistanceIcon,
  EyeIcon,
  EyeOffIcon,
  FilterIcon,
  GiftIcon,
  GpsIcon,
  LocationPinIcon,
  ShieldIcon,
  GridIcon,
  InfoIcon,
  MenuIcon,
  MoodHappyIcon,
  MoodOkIcon,
  MoodSadIcon,
  MusicNoteIcon,
  MusicOffIcon,
  PaceIcon,
  RideIcon,
  RunIcon,
  RibbonIcon,
  SearchIcon,
  SettingsIcon,
  ShareIcon,
  SortIcon,
  StopIcon,
  TimeIcon,
  TrashIcon,
  WalkIcon,
};

export function IconShowcase() {
  return (
    <ShowcaseSection title={zhTW.showcase.sections.icon}>
      <ul className="grid grid-cols-3 gap-3 phone:grid-cols-4 lg:grid-cols-6">
        {Object.entries(ICONS).map(([name, IconComponent]) => (
          <li
            key={name}
            className="flex min-w-0 flex-col items-center gap-2 rounded-md bg-surface p-3 shadow-chip"
          >
            <IconComponent className="size-8" />
            <span className="max-w-full text-center text-micro break-all">{name}</span>
          </li>
        ))}
      </ul>
    </ShowcaseSection>
  );
}
