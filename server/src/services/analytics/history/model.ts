export type MatchResultView = 'win' | 'loss';
export type MatchModeView = 'ONLINE' | 'AI';
export type AiDifficultyView = 'easy' | 'medium' | 'hard';

export interface DataAvailability {
  shots: boolean;
  shipStats: boolean;
  boards: boolean;
  rating: boolean;
}

export interface RatingTriple {
  before: number;
  after: number;
  delta: number;
}

export interface ShipStatsView {
  '1': number;
  '2': number;
  '3': number;
  '4': number;
}

export interface ParticipantMapInput {
  userId: string;
  result: 'WIN' | 'LOSS';
  shots: number | null;
  hits: number | null;
  misses: number | null;
  ratingBefore: number | null;
  ratingAfter: number | null;
  ratingDelta: number | null;
  hasShots: boolean;
  hasShipStats: boolean;
  hasBoards: boolean;
  hasRating: boolean;
  user: { displayName: string };
}

export interface MatchParticipantBlock {
  userId: string | null;
  displayName: string;
  result: MatchResultView;
  shots: number | null;
  hits: number | null;
  misses: number | null;
  accuracy: number | null;
  rating: RatingTriple | null;
  shipStats: ShipStatsView | null;
  dataAvailability: DataAvailability;
}

export interface MatchSummary {
  id: string;
  mode: MatchModeView;
  aiDifficulty: AiDifficultyView | null;
  status: 'FINISHED' | 'FORFEITED';
  result: MatchResultView;
  opponent: { userId: string | null; displayName: string };
  finishedAt: string;
  startedAt: string | null;
  durationSec: number | null;
  shots: number | null;
  hits: number | null;
  misses: number | null;
  accuracy: number | null;
  rating: RatingTriple | null;
  dataAvailability: DataAvailability;
}

export interface BoardCellView {
  x: number;
  y: number;
  state: 'empty' | 'miss' | 'hit' | 'sunk';
  shipId: number | null;
  auto?: boolean;
}

export interface BoardShipView {
  id: number;
  size: number;
  sunk: boolean;
  cells: Array<{ x: number; y: number }>;
}

export interface BoardView {
  version: 1;
  fieldSize: number;
  cells: BoardCellView[];
  ships: BoardShipView[];
}

export type MatchDetail = Omit<MatchSummary, 'opponent'> & {
  opponent: MatchParticipantBlock;
  you: MatchParticipantBlock;
  boards: {
    own: BoardView | null;
    opponent: BoardView | null;
  };
};

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface MatchListFilters {
  page: number;
  limit: number;
  result?: 'win' | 'loss';
  opponent?: string;
  mode?: MatchModeView;
  from?: string;
  to?: string;
}

export interface MatchListResult {
  items: MatchSummary[];
  pagination: PaginationMeta;
}
