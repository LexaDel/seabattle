import type { AiDifficulty, PreparedPlacement } from '@seabattle/game-core';
import type { FC, ReactNode } from 'react';

import { useRichTranslation, useTranslation } from '@/shared/i18n';
import { BattleShip } from '@/widgets/battleship';
import { HandoffScreen } from '@/widgets/handoff';
import { AI_DIFFICULTY, GAME_MODE } from '@seabattle/game-core';
import { useState } from 'react';

import { useLocalBattleShip } from '../../model/useLocalBattleShip';
import { useReportLocalAiMatch } from '../../model/useReportLocalAiMatch';

const richTags = {
  player: (chunks: ReactNode) => <strong>{chunks}</strong>,
};

interface LocalBattleGameProps {
  players: string[];
  difficulty?: AiDifficulty;
  placements?: { player1?: PreparedPlacement; player2?: PreparedPlacement };
  onBack: () => void;
}

export const LocalBattleGame: FC<LocalBattleGameProps> = ({ players, difficulty, placements, onBack }) => {
  const t = useTranslation();
  const rich = useRichTranslation();
  const gameMode = players.length === 1 ? GAME_MODE.USER_VS_PC : GAME_MODE.USER_VS_USER;
  const { gameView, onShot, perspectivePlayerId, state } = useLocalBattleShip(
    players,
    gameMode,
    difficulty,
    placements,
  );
  useReportLocalAiMatch({
    state,
    players,
    gameMode,
    difficulty: difficulty ?? AI_DIFFICULTY.MEDIUM,
  });
  const [confirmedTurnPlayerId, setConfirmedTurnPlayerId] = useState<string | null>(
    gameMode === GAME_MODE.USER_VS_USER ? null : (gameView.currentTurnPlayerId ?? null),
  );

  const isHotSeat = gameMode === GAME_MODE.USER_VS_USER;
  const currentTurnPlayerId = gameView.currentTurnPlayerId;
  const needsHandoff = isHotSeat && gameView.status === 'IN_PROGRESS' && currentTurnPlayerId !== confirmedTurnPlayerId;

  const handleConfirmHandoff = () => {
    if (currentTurnPlayerId !== null) {
      setConfirmedTurnPlayerId(currentTurnPlayerId);
    }
  };

  if (needsHandoff && currentTurnPlayerId) {
    const fallbackName = t('game.local.fallbackPlayer');
    const currentPlayerName = gameView.players.find((p) => p.id === currentTurnPlayerId)?.name ?? fallbackName;
    const prevPlayerName = gameView.players.find((p) => p.id !== currentTurnPlayerId)?.name ?? fallbackName;

    return (
      <HandoffScreen
        title={t('game.setup.handoff.title')}
        description={rich('game.local.handoff.description', { playerName: currentPlayerName, ...richTags })}
        progressItems={[
          { label: t('game.local.handoff.progress.done', { name: prevPlayerName }), done: true },
          { label: t('game.local.handoff.progress.ready', { name: currentPlayerName }), done: false },
        ]}
        confirmLabel={t('game.local.handoff.confirm', { name: currentPlayerName })}
        onConfirm={handleConfirmHandoff}
      />
    );
  }

  return <BattleShip gameView={gameView} onShot={onShot} perspectivePlayerId={perspectivePlayerId} onBack={onBack} />;
};
