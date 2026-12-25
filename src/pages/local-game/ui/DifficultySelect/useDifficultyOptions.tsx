import type { JSX } from 'react';

import { useTranslation } from '@/shared/i18n';

import type { AiDifficulty } from '../../model';

import { AI_DIFFICULTY, IMPLEMENTED_AI_DIFFICULTIES } from '../../model';

export interface DifficultyOption {
  difficulty: AiDifficulty;
  title: string;
  description: string;
  badge: string;
  icon: JSX.Element;
  isImplemented: boolean;
}

export function useDifficultyOptions(): DifficultyOption[] {
  const t = useTranslation();

  return [
    {
      difficulty: AI_DIFFICULTY.EASY,
      title: t('game.difficulty.easy.title'),
      description: t('game.difficulty.easy.description'),
      badge: t('game.difficulty.easy.badge'),
      icon: <span aria-hidden="true">◎</span>,
      isImplemented: IMPLEMENTED_AI_DIFFICULTIES.includes(AI_DIFFICULTY.EASY),
    },
    {
      difficulty: AI_DIFFICULTY.MEDIUM,
      title: t('game.difficulty.medium.title'),
      description: t('game.difficulty.medium.description'),
      badge: t('game.difficulty.medium.badge'),
      icon: <span aria-hidden="true">◉</span>,
      isImplemented: IMPLEMENTED_AI_DIFFICULTIES.includes(AI_DIFFICULTY.MEDIUM),
    },
    {
      difficulty: AI_DIFFICULTY.HARD,
      title: t('game.difficulty.hard.title'),
      description: t('game.difficulty.hard.description'),
      badge: t('game.difficulty.hard.badge'),
      icon: <span aria-hidden="true">✹</span>,
      isImplemented: IMPLEMENTED_AI_DIFFICULTIES.includes(AI_DIFFICULTY.HARD),
    },
  ];
}
