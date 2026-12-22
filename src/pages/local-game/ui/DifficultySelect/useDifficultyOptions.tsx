import type { JSX } from 'react';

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

const DIFFICULTY_ITEMS: Omit<DifficultyOption, 'isImplemented'>[] = [
  {
    difficulty: AI_DIFFICULTY.EASY,
    title: 'Легко',
    description: 'ИИ стреляет случайно. Хорошо для тренировки.',
    badge: 'Новичок',
    icon: <span aria-hidden="true">🎯</span>,
  },
  {
    difficulty: AI_DIFFICULTY.MEDIUM,
    title: 'Средне',
    description: 'ИИ использует вероятности. Интересный бой.',
    badge: 'Опытный',
    icon: <span aria-hidden="true">⚔️</span>,
  },
  {
    difficulty: AI_DIFFICULTY.HARD,
    title: 'Сложно',
    description: 'ИИ помнит ваши ходы и адаптируется.',
    badge: 'Адмирал',
    icon: <span aria-hidden="true">🔥</span>,
  },
];

export function useDifficultyOptions(): DifficultyOption[] {
  return DIFFICULTY_ITEMS.map((item) => ({
    ...item,
    isImplemented: IMPLEMENTED_AI_DIFFICULTIES.includes(item.difficulty),
  }));
}
