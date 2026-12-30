import type { FC } from 'react';

import { useI18n, useTranslation } from '@/shared/i18n';
import { useBreakpoint } from '@/shared/lib';
import { Button, Table, Typography } from '@/shared/ui';

import type { MatchListResult } from '../../model';

import { getMatchRowView } from '../../model';
import { HistoryMatchCards } from '../HistoryMatchCards';
import { HistoryMatchTable } from '../HistoryMatchTable';
import { HistoryPagination } from '../HistoryPagination';

import './HistoryResults.scss';

export interface HistoryResultsProps {
  result: MatchListResult;
  page: number;
  isFiltered: boolean;
  selectedMatchId: string | null;
  detailPanelId: string;
  isRefreshing?: boolean;
  onToggleMatch: (matchId: string) => void;
  onResetFilters: () => void;
  onPageChange: (page: number) => void;
}

export const HistoryResults: FC<HistoryResultsProps> = ({
  result,
  page,
  isFiltered,
  selectedMatchId,
  detailPanelId,
  isRefreshing = false,
  onToggleMatch,
  onResetFilters,
  onPageChange,
}) => {
  const t = useTranslation();
  const { locale } = useI18n();
  const { isMobile } = useBreakpoint();
  const matches = result.items.map((match) => getMatchRowView(match, locale, t));
  const paginationFooter =
    result.pagination.totalPages > 1 ? (
      <HistoryPagination page={page} totalPages={result.pagination.totalPages} onPageChange={onPageChange} />
    ) : undefined;

  return (
    <>
      <Typography variant="small" color="secondary" className="history__summary">
        {t('history.summary', { total: result.pagination.total })}
      </Typography>

      {result.items.length === 0 ? (
        <div className="history__empty">
          <Typography variant="body" color="secondary">
            {isFiltered ? t('history.emptyFiltered') : t('history.empty')}
          </Typography>
          {isFiltered && (
            <Button size="small" variant="secondary" onClick={onResetFilters}>
              {t('history.resetFilters')}
            </Button>
          )}
        </div>
      ) : (
        <Table
          label={t('history.table.label')}
          resetScrollKey={page}
          footer={paginationFooter}
          aria-busy={isRefreshing || undefined}
        >
          {isMobile ? (
            <HistoryMatchCards
              matches={matches}
              selectedMatchId={selectedMatchId}
              detailPanelId={detailPanelId}
              onToggleMatch={onToggleMatch}
            />
          ) : (
            <HistoryMatchTable
              matches={matches}
              selectedMatchId={selectedMatchId}
              detailPanelId={detailPanelId}
              onToggleMatch={onToggleMatch}
            />
          )}
        </Table>
      )}
    </>
  );
};
