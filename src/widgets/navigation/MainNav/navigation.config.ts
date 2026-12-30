import type { MessageKey } from '@/shared/i18n';
import type { IconName } from '@/shared/ui';

export interface NavigationItem {
  key: string;
  path: string;
  labelKey: MessageKey;
  iconName: IconName;
}

export const NAVIGATION_ITEMS: readonly NavigationItem[] = [
  {
    key: 'play',
    path: '/',
    labelKey: 'nav.play',
    iconName: 'gamepad',
  },
  {
    key: 'history',
    path: '/history',
    labelKey: 'nav.history',
    iconName: 'history',
  },
  {
    key: 'rating',
    path: '/rating',
    labelKey: 'nav.rating',
    iconName: 'trophy',
  },
];
