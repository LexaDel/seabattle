import type { JSX } from 'react';

import { useTranslation } from '@/shared/i18n';

import type { LocalGameMode } from '../../../local-game/model';

import { LOCAL_GAME_MODE } from '../../../local-game/model';

export interface GameModeOption {
  mode: LocalGameMode;
  title: string;
  description: string;
  badge: string;
  onlineOnly: boolean;
  icon: JSX.Element;
}

export function useGameModeOptions(): GameModeOption[] {
  const t = useTranslation();

  return [
    {
      mode: LOCAL_GAME_MODE.VS_COMPUTER,
      title: t('home.mode.vsComputer.title'),
      description: t('home.mode.vsComputer.description'),
      badge: t('home.mode.vsComputer.badge'),
      onlineOnly: false,
      icon: <span aria-hidden="true">💻</span>,
    },
    {
      mode: LOCAL_GAME_MODE.HOT_SEAT,
      title: t('home.mode.hotSeat.title'),
      description: t('home.mode.hotSeat.description'),
      badge: t('home.mode.hotSeat.badge'),
      onlineOnly: false,
      icon: <span aria-hidden="true">👥</span>,
    },
    {
      mode: LOCAL_GAME_MODE.ONLINE,
      title: t('home.mode.online.title'),
      description: t('home.mode.online.description'),
      badge: t('home.mode.online.badge'),
      onlineOnly: true,
      icon: <span aria-hidden="true">🌐</span>,
    },
  ];
}
