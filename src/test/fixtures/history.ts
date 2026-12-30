import type {
  BoardCellView,
  BoardView,
  MatchDetail,
  MatchListResult,
  MatchParticipantBlock,
  MatchSummary,
} from '../../features/history/model';

export function makeBoardView(overrides: Partial<BoardView> = {}): BoardView {
  const fieldSize = overrides.fieldSize ?? 10;
  const cells: BoardCellView[] =
    overrides.cells ??
    Array.from({ length: fieldSize * fieldSize }, (_, index) => ({
      x: Math.floor(index / fieldSize),
      y: index % fieldSize,
      state: 'empty',
      shipId: null,
    }));

  return {
    version: 1,
    fieldSize,
    cells,
    ships: overrides.ships ?? [],
  };
}

export function makeParticipantBlock(overrides: Partial<MatchParticipantBlock> = {}): MatchParticipantBlock {
  return {
    userId: 'user-1',
    displayName: 'Alice',
    result: 'win',
    shots: 34,
    hits: 15,
    misses: 19,
    accuracy: 15 / 34,
    rating: { before: 1500, after: 1516, delta: 16 },
    shipStats: { '1': 4, '2': 3, '3': 2, '4': 1 },
    dataAvailability: { shots: true, shipStats: true, boards: true, rating: true },
    ...overrides,
  };
}

export function makeMatchSummary(overrides: Partial<MatchSummary> = {}): MatchSummary {
  return {
    id: 'match-1',
    mode: 'ONLINE',
    aiDifficulty: null,
    status: 'FINISHED',
    result: 'win',
    opponent: { userId: 'opponent-1', displayName: 'Адмирал_Х' },
    finishedAt: '2026-12-17T14:32:00.000Z',
    startedAt: '2026-12-17T14:20:00.000Z',
    durationSec: 720,
    shots: 34,
    hits: 15,
    misses: 19,
    accuracy: 15 / 34,
    rating: { before: 1500, after: 1516, delta: 16 },
    dataAvailability: { shots: true, shipStats: true, boards: true, rating: true },
    ...overrides,
  };
}

export function makeMatchListResult(overrides: Partial<MatchListResult> = {}): MatchListResult {
  return {
    items: [makeMatchSummary()],
    pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    ...overrides,
  };
}

export function makeMatchDetail(overrides: Partial<MatchDetail> = {}): MatchDetail {
  const you = overrides.you ?? makeParticipantBlock();
  const opponent =
    overrides.opponent ??
    makeParticipantBlock({
      userId: 'opponent-1',
      displayName: 'Адмирал_Х',
      result: 'loss',
      shots: 30,
      hits: 12,
      misses: 18,
      accuracy: 12 / 30,
      rating: { before: 1520, after: 1500, delta: -20 },
      shipStats: { '1': 3, '2': 2, '3': 1, '4': 0 },
    });

  return {
    id: 'match-1',
    mode: 'ONLINE',
    aiDifficulty: null,
    status: 'FINISHED',
    result: you.result,
    opponent,
    you,
    finishedAt: '2026-12-17T14:32:00.000Z',
    startedAt: '2026-12-17T14:20:00.000Z',
    durationSec: 720,
    shots: you.shots,
    hits: you.hits,
    misses: you.misses,
    accuracy: you.accuracy,
    rating: you.rating,
    dataAvailability: you.dataAvailability,
    boards: {
      own: makeBoardView(),
      opponent: makeBoardView(),
    },
    ...overrides,
  };
}
