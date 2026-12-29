import type { FC, SVGProps } from 'react';

import { AnchorIcon } from './icons/AnchorIcon';
import { BarChartIcon } from './icons/BarChartIcon';
import { BurgerIcon } from './icons/BurgerIcon';
import { CheckIcon } from './icons/CheckIcon';
import { ChevronDownIcon } from './icons/ChevronDownIcon';
import { ChevronRightIcon } from './icons/ChevronRightIcon';
import { CloseIcon } from './icons/CloseIcon';
import { GamepadIcon } from './icons/GamepadIcon';
import { GlobeIcon } from './icons/GlobeIcon';
import { HistoryIcon } from './icons/HistoryIcon';
import { LayersIcon } from './icons/LayersIcon';
import { LogoutIcon } from './icons/LogoutIcon';
import { MoonIcon } from './icons/MoonIcon';
import { SunIcon } from './icons/SunIcon';
import { TargetIcon } from './icons/TargetIcon';
import { TrashIcon } from './icons/TrashIcon';
import { TrophyIcon } from './icons/TrophyIcon';
import { UsersIcon } from './icons/UsersIcon';

import './Icon.scss';

export const ICON_NAMES = [
  'anchor',
  'bar-chart',
  'burger',
  'check',
  'chevron-down',
  'chevron-right',
  'close',
  'gamepad',
  'globe',
  'history',
  'layers',
  'logout',
  'moon',
  'sun',
  'target',
  'trash',
  'trophy',
  'users',
] as const;

export type IconName = (typeof ICON_NAMES)[number];

export interface IconProps extends SVGProps<SVGSVGElement> {
  name: IconName;
  size?: 'sm' | 'md';
}

const ICON_MAP: Record<IconName, FC<SVGProps<SVGSVGElement>>> = {
  anchor: AnchorIcon,
  'bar-chart': BarChartIcon,
  burger: BurgerIcon,
  check: CheckIcon,
  'chevron-down': ChevronDownIcon,
  'chevron-right': ChevronRightIcon,
  close: CloseIcon,
  gamepad: GamepadIcon,
  globe: GlobeIcon,
  history: HistoryIcon,
  layers: LayersIcon,
  logout: LogoutIcon,
  moon: MoonIcon,
  sun: SunIcon,
  target: TargetIcon,
  trash: TrashIcon,
  trophy: TrophyIcon,
  users: UsersIcon,
};

export const Icon: FC<IconProps> = ({ name, size = 'md', className, ...props }) => {
  const IconComponent = ICON_MAP[name];

  return <IconComponent className={`ui-icon ui-icon--${size}${className ? ` ${className}` : ''}`} {...props} />;
};
