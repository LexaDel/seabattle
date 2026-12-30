import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Typography, VisuallyHidden } from '@/shared/ui';
import { useId } from 'react';

import { useMatchHistoryQuery } from '../../api';
import { useHistoryListState } from '../../model';
import { HistoryError } from '../HistoryError';
import { HistoryFilters } from '../HistoryFilters';
import { HistoryResults } from '../HistoryResults';
import { MatchDetailPanel } from '../MatchDetailPanel';

import './HistoryContent.scss';

export const HistoryContent: FC = () => {
  const t = useTranslation();
  const detailPanelId = useId();
  const {
    filters,
    resultFilter,
    searchInput,
    isFiltered,
    selectedMatchId,
    setResultFilter,
    changeSearchInput,
    resetFilters,
    goToPage,
    toggleMatch,
    closeDetail,
  } = useHistoryListState();
  const { data, error, isLoading, isFetching, refetch } = useMatchHistoryQuery(filters);

  const handleRetry = () => {
    void refetch();
  };

  return (
    <div className="history">
      <HistoryFilters
        resultFilter={resultFilter}
        searchValue={searchInput}
        onResultFilterChange={setResultFilter}
        onSearchChange={changeSearchInput}
      />

      {data === undefined && isLoading && <Typography role="status">{t('history.loading')}</Typography>}

      {data === undefined && error !== null && <HistoryError error={error} onRetry={handleRetry} />}

      {data !== undefined && (
        <>
          {isFetching && <VisuallyHidden role="status">{t('history.loading')}</VisuallyHidden>}
          {error !== null && <HistoryError error={error} onRetry={handleRetry} />}
          <HistoryResults
            result={data}
            page={data.pagination.page}
            isFiltered={isFiltered}
            selectedMatchId={selectedMatchId}
            detailPanelId={detailPanelId}
            isRefreshing={isFetching}
            onToggleMatch={toggleMatch}
            onResetFilters={resetFilters}
            onPageChange={goToPage}
          />
        </>
      )}

      {selectedMatchId !== null && (
        <MatchDetailPanel matchId={selectedMatchId} panelId={detailPanelId} onClose={closeDetail} />
      )}
    </div>
  );
};
