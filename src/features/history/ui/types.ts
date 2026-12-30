import type { MatchRowView } from '../model';

export interface HistoryMatchListProps {
  matches: MatchRowView[];
  selectedMatchId: string | null;
  detailPanelId: string;
  onToggleMatch: (matchId: string) => void;
}
