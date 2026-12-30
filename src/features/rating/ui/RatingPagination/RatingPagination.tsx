import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Pagination, PaginationItem } from '@/shared/ui';

import { getRatingPaginationItems } from '../../model';

import './RatingPagination.scss';

export interface RatingPaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

interface RatingPageButtonProps {
  page: number;
  active: boolean;
  onSelect: (page: number) => void;
}

const RatingPageButton: FC<RatingPageButtonProps> = ({ page, active, onSelect }) => {
  const t = useTranslation();
  const handleClick = () => {
    onSelect(page);
  };

  return (
    <PaginationItem active={active} aria-label={t('rating.pagination.page', { page })} onClick={handleClick}>
      {page}
    </PaginationItem>
  );
};

export const RatingPagination: FC<RatingPaginationProps> = ({ page, totalPages, onPageChange }) => {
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
    <Pagination className="rating-pagination" aria-label={t('rating.pagination.label')}>
      <PaginationItem aria-label={t('rating.pagination.prev')} disabled={page <= 1} onClick={handlePreviousPage}>
        ←
      </PaginationItem>
      {getRatingPaginationItems(page, totalPages).map((item) =>
        item.type === 'ellipsis' ? (
          <span key={item.key} className="rating-pagination__ellipsis" aria-hidden="true">
            …
          </span>
        ) : (
          <RatingPageButton key={item.page} page={item.page} active={item.page === page} onSelect={onPageChange} />
        ),
      )}
      <PaginationItem aria-label={t('rating.pagination.next')} disabled={page >= totalPages} onClick={handleNextPage}>
        →
      </PaginationItem>
    </Pagination>
  );
};
