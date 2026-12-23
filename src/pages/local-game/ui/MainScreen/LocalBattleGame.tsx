import type { AiDifficulty, PreparedPlacement } from '@seabattle/game-core';
import type { FC } from 'react';

import { BattleShip } from '@/widgets/battleship';
import { HandoffScreen } from '@/widgets/handoff';
import { GAME_MODE } from '@seabattle/game-core';
import { useState } from 'react';

import { useLocalBattleShip } from '../../model/useLocalBattleShip';

interface LocalBattleGameProps {
  players: string[];
  difficulty?: AiDifficulty;
  placements?: { player1?: PreparedPlacement; player2?: PreparedPlacement };
  onBack: () => void;
}

export const LocalBattleGame: FC<LocalBattleGameProps> = ({ players, difficulty, placements, onBack }) => {
  const gameMode = players.length === 1 ? GAME_MODE.USER_VS_PC : GAME_MODE.USER_VS_USER;
  const { gameView, onShot, perspectivePlayerId } = useLocalBattleShip(players, gameMode, difficulty, placements);
  const [confirmedTurnPlayerId, setConfirmedTurnPlayerId] = useState<string | null>(
    gameMode === GAME_MODE.USER_VS_USER ? null : (gameView.currentTurnPlayerId ?? null),
  );

  const isHotSeat = gameMode === GAME_MODE.USER_VS_USER;
  const currentTurnPlayerId = gameView.currentTurnPlayerId;
  const needsHandoff = isHotSeat && gameView.status === 'IN_PROGRESS' && currentTurnPlayerId !== confirmedTurnPlayerId;

  if (needsHandoff && currentTurnPlayerId) {
    const currentPlayerName = gameView.players.find((p) => p.id === currentTurnPlayerId)?.name ?? 'Игрок';
    const prevPlayerName = gameView.players.find((p) => p.id !== currentTurnPlayerId)?.name ?? 'Игрок';

    return (
      <HandoffScreen
        title="Передайте устройство"
        description={
          <>
            Следующий ход: <strong>{currentPlayerName}</strong>. Передайте устройство этому игроку.
          </>
        }
        progressItems={[
          { label: `${prevPlayerName} — ход завершён`, done: true },
          { label: `${currentPlayerName} — готов к ходу`, done: false },
        ]}
        confirmLabel={`Я ${currentPlayerName}, мой ход`}
        onConfirm={() => setConfirmedTurnPlayerId(currentTurnPlayerId)}
      />
    );
  }

  return <BattleShip gameView={gameView} onShot={onShot} perspectivePlayerId={perspectivePlayerId} onBack={onBack} />;
};
