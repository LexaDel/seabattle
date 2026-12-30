import type { ChangeEvent, FC, ReactNode } from 'react';

import { useTranslation } from '@/shared/i18n';
import { FilterGroup, FilterGroupItem, Input } from '@/shared/ui';

import type { HistoryResultFilter } from '../../model';

import './HistoryFilters.scss';

export interface HistoryFiltersProps {
  resultFilter: HistoryResultFilter;
  searchValue: string;
  onResultFilterChange: (filter: HistoryResultFilter) => void;
  onSearchChange: (value: string) => void;
}

interface ResultFilterButtonProps {
  value: HistoryResultFilter;
  active: boolean;
  onSelect: (filter: HistoryResultFilter) => void;
  children: ReactNode;
}

const ResultFilterButton: FC<ResultFilterButtonProps> = ({ value, active, onSelect, children }) => {
  const handleClick = () => {
    onSelect(value);
  };

  return (
    <FilterGroupItem active={active} aria-pressed={active} onClick={handleClick}>
      {children}
    </FilterGroupItem>
  );
};

export const HistoryFilters: FC<HistoryFiltersProps> = ({
  resultFilter,
  searchValue,
  onResultFilterChange,
  onSearchChange,
}) => {
  const t = useTranslation();

  const handleSearchChange = (event: ChangeEvent<HTMLInputElement>) => {
    onSearchChange(event.target.value);
  };

  return (
    <div className="history__filters">
      <FilterGroup role="group" aria-label={t('history.filters.label')}>
        <ResultFilterButton value="all" active={resultFilter === 'all'} onSelect={onResultFilterChange}>
          {t('history.filters.all')}
        </ResultFilterButton>
        <ResultFilterButton value="win" active={resultFilter === 'win'} onSelect={onResultFilterChange}>
          {t('history.filters.win')}
        </ResultFilterButton>
        <ResultFilterButton value="loss" active={resultFilter === 'loss'} onSelect={onResultFilterChange}>
          {t('history.filters.loss')}
        </ResultFilterButton>
      </FilterGroup>

      <Input
        className="history__search"
        label={t('history.search.label')}
        placeholder={t('history.search.placeholder')}
        value={searchValue}
        autoComplete="off"
        onChange={handleSearchChange}
      />
    </div>
  );
};
