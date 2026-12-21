import type { FC } from 'react';

import './TurnLabel.scss';

export interface TurnLabelProps {
  playerNames: readonly string[];
  currentPlayerName?: string;
}

export const TurnLabel: FC<TurnLabelProps> = ({ playerNames, currentPlayerName }) => {
  const labels = [...playerNames.map((name) => `Ход: ${name}`), `Ход: ${currentPlayerName ?? ''}`];
  const longestLabel = labels.reduce((longest, label) => (label.length > longest.length ? label : longest), '');

  return (
    <span className="turn-label">
      <span className="turn-label__sizer" aria-hidden="true">
        {longestLabel}
      </span>
      <span className="turn-label__current">Ход: {currentPlayerName}</span>
    </span>
  );
};
