import { useEffect, useReducer, useRef } from 'react';

import type { HistoryResultFilter, MatchListFilters } from './types';

import { normalizeMatchListFilters } from './matchListFilters';

const HISTORY_PAGE_SIZE = 20;
const HISTORY_SEARCH_DEBOUNCE_MS = 300;

interface HistoryListState {
  resultFilter: HistoryResultFilter;
  searchInput: string;
  opponentQuery: string;
  page: number;
  selectedMatchId: string | null;
}

type HistoryListAction =
  | { type: 'searchInputChanged'; value: string }
  | { type: 'searchCommitted'; opponent: string }
  | { type: 'resultFilterChanged'; resultFilter: HistoryResultFilter }
  | { type: 'pageChanged'; page: number }
  | { type: 'matchToggled'; matchId: string }
  | { type: 'detailClosed' }
  | { type: 'filtersReset' };

const INITIAL_STATE: HistoryListState = {
  resultFilter: 'all',
  searchInput: '',
  opponentQuery: '',
  page: 1,
  selectedMatchId: null,
};

function historyListReducer(state: HistoryListState, action: HistoryListAction): HistoryListState {
  switch (action.type) {
    case 'searchInputChanged':
      return state.searchInput === action.value ? state : { ...state, searchInput: action.value };
    case 'searchCommitted':
      if (state.opponentQuery === action.opponent) {
        return state;
      }

      return {
        ...state,
        opponentQuery: action.opponent,
        page: 1,
        selectedMatchId: null,
      };
    case 'resultFilterChanged':
      if (state.resultFilter === action.resultFilter) {
        return state;
      }

      return {
        ...state,
        resultFilter: action.resultFilter,
        page: 1,
        selectedMatchId: null,
      };
    case 'pageChanged':
      if (!Number.isInteger(action.page) || action.page < 1 || action.page === state.page) {
        return state;
      }

      return {
        ...state,
        page: action.page,
        selectedMatchId: null,
      };
    case 'matchToggled':
      return {
        ...state,
        selectedMatchId: state.selectedMatchId === action.matchId ? null : action.matchId,
      };
    case 'detailClosed':
      return state.selectedMatchId === null ? state : { ...state, selectedMatchId: null };
    case 'filtersReset':
      return INITIAL_STATE;
  }
}

export function useHistoryListState() {
  const [state, dispatch] = useReducer(historyListReducer, INITIAL_STATE);
  const searchTimerRef = useRef<number | null>(null);

  const clearSearchTimer = () => {
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current);
      searchTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (searchTimerRef.current !== null) {
        window.clearTimeout(searchTimerRef.current);
      }
    };
  }, []);

  const changeSearchInput = (value: string) => {
    dispatch({ type: 'searchInputChanged', value });
    clearSearchTimer();
    searchTimerRef.current = window.setTimeout(() => {
      searchTimerRef.current = null;
      dispatch({ type: 'searchCommitted', opponent: value.trim() });
    }, HISTORY_SEARCH_DEBOUNCE_MS);
  };

  const setResultFilter = (resultFilter: HistoryResultFilter) => {
    dispatch({ type: 'resultFilterChanged', resultFilter });
  };

  const resetFilters = () => {
    clearSearchTimer();
    dispatch({ type: 'filtersReset' });
  };

  const goToPage = (page: number) => {
    dispatch({ type: 'pageChanged', page });
  };

  const toggleMatch = (matchId: string) => {
    dispatch({ type: 'matchToggled', matchId });
  };

  const closeDetail = () => {
    dispatch({ type: 'detailClosed' });
  };

  const filters: MatchListFilters = normalizeMatchListFilters({
    page: state.page,
    limit: HISTORY_PAGE_SIZE,
    result: state.resultFilter === 'all' ? undefined : state.resultFilter,
    opponent: state.opponentQuery,
  });

  return {
    filters,
    page: state.page,
    resultFilter: state.resultFilter,
    searchInput: state.searchInput,
    isFiltered: state.resultFilter !== 'all' || state.opponentQuery.length > 0,
    selectedMatchId: state.selectedMatchId,
    setResultFilter,
    changeSearchInput,
    resetFilters,
    goToPage,
    toggleMatch,
    closeDetail,
  };
}
