import type { FC } from 'react';

import { DifficultyCard, PageHeader } from '@/shared/ui';

import type { AiDifficulty } from '../../model';

import { useDifficultyOptions } from './useDifficultyOptions';

import './DifficultySelect.scss';

interface DifficultySelectProps {
  onSelect: (difficulty: AiDifficulty) => void;
}

export const DifficultySelect: FC<DifficultySelectProps> = ({ onSelect }) => {
  const options = useDifficultyOptions();

  return (
    <div className="difficulty-select">
      <PageHeader title="Против компьютера" subtitle="Выберите уровень сложности" />
      <nav className="difficulty-select__menu" aria-label="Выбор уровня сложности">
        {options.map(({ difficulty, title, description, badge, icon, isImplemented }) => (
          <DifficultyCard
            key={difficulty}
            value={difficulty}
            title={title}
            description={isImplemented ? description : 'В разработке'}
            icon={icon}
            badge={badge}
            disabled={!isImplemented}
            onChoose={() => onSelect(difficulty)}
          />
        ))}
      </nav>
    </div>
  );
};
