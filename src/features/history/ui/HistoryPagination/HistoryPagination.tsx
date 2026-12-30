import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Pagination, PaginationItem } from '@/shared/ui';

import { getPaginationItems } from '../../model';

import './HistoryPagination.scss';

export interface HistoryPaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

interface HistoryPageButtonProps {
  page: number;
  active: boolean;
  onSelect: (page: number) => void;
}

const HistoryPageButton: FC<HistoryPageButtonProps> = ({ page, active, onSelect }) => {
  const t = useTranslation();
  const handleClick = () => {
    onSelect(page);
  };

  return (
    <PaginationItem active={active} aria-label={t('history.pagination.page', { page })} onClick={handleClick}>
      {page}
    </PaginationItem>
  );
};

export const HistoryPagination: FC<HistoryPaginationProps> = ({ page, totalPages, onPageChange }) => {
  const t = useTranslation();

  if (totalPages <= 1) {
    return null;
  }

  const handlePreviousPage = () => {
    if (page > 1) {
      onPageChange(page - 1);
    }
  };

  const handleNextPage = () => {
    if (page < totalPages) {
      onPageChange(page + 1);
    }
  };

  return (
    <Pagination className="history__pagination" aria-label={t('history.pagination.label')}>
      <PaginationItem aria-label={t('history.pagination.prev')} disabled={page <= 1} onClick={handlePreviousPage}>
        ←
      </PaginationItem>
      {getPaginationItems(page, totalPages).map((item) =>
        item.type === 'ellipsis' ? (
          <span key={item.key} className="history__ellipsis" aria-hidden="true">
            …
          </span>
        ) : (
          <HistoryPageButton key={item.page} page={item.page} active={item.page === page} onSelect={onPageChange} />
        ),
      )}
      <PaginationItem aria-label={t('history.pagination.next')} disabled={page >= totalPages} onClick={handleNextPage}>
        →
      </PaginationItem>
    </Pagination>
  );
};
