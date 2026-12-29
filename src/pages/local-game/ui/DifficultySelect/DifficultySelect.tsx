import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { DifficultyCard, PageHeader } from '@/shared/ui';

import type { AiDifficulty } from '../../model';

import { useDifficultyOptions } from './useDifficultyOptions';

import './DifficultySelect.scss';

interface DifficultySelectProps {
  onSelect: (difficulty: AiDifficulty) => void;
}

export const DifficultySelect: FC<DifficultySelectProps> = ({ onSelect }) => {
  const t = useTranslation();
  const options = useDifficultyOptions();
  const handleChoose = (value: string) => {
    onSelect(value as AiDifficulty);
  };

  return (
    <div className="difficulty-select">
      <PageHeader title={t('game.difficulty.title')} subtitle={t('game.difficulty.subtitle')} />
      <nav className="difficulty-select__menu" aria-label={t('game.difficulty.aria')}>
        {options.map(({ difficulty, title, description, badge, icon, isImplemented }) => (
          <DifficultyCard
            key={difficulty}
            value={difficulty}
            title={title}
            description={isImplemented ? description : t('game.difficulty.inDevelopment')}
            icon={icon}
            badge={badge}
            disabled={!isImplemented}
            onChoose={handleChoose}
          />
        ))}
      </nav>
    </div>
  );
};
