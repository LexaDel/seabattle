import type { JSX } from 'react';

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

const GAME_MODE_OPTIONS: GameModeOption[] = [
  {
    mode: LOCAL_GAME_MODE.VS_COMPUTER,
    title: 'Против компьютера',
    description: 'Тренировка и матчи с ИИ. Три уровня сложности.',
    badge: 'ОФФЛАЙН',
    onlineOnly: false,
    icon: <span aria-hidden="true">🤖</span>,
  },
  {
    mode: LOCAL_GAME_MODE.HOT_SEAT,
    title: 'На одном устройстве',
    description: 'Два игрока по очереди на одном устройстве.',
    badge: 'HOT-SEAT',
    onlineOnly: false,
    icon: <span aria-hidden="true">👥</span>,
  },
  {
    mode: LOCAL_GAME_MODE.ONLINE,
    title: 'Онлайн-матч',
    description: 'Случайный соперник или игра с другом по ссылке.',
    badge: 'В СЕТИ',
    onlineOnly: true,
    icon: <span aria-hidden="true">🌐</span>,
  },
];

export function useGameModeOptions(): GameModeOption[] {
  return GAME_MODE_OPTIONS;
}
