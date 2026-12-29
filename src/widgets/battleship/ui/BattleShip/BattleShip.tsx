import type { RowView } from '@/entities/field';
import type { ChangeEvent, FC } from 'react';

import { type TurnIndicatorOwner } from '@/entities/game';
import { PlayerInfoForm } from '@/entities/player';
import { useTranslation } from '@/shared/i18n';
import { Checkbox } from '@/shared/ui';
import { useState } from 'react';

import type { BattleShipGameView } from '../../model';

import { useGameOverSummary } from '../../model';
import { GameOver } from '../GameOver';
import { BoardSection } from './BoardSection';
import { InfoPlayerModal } from './InfoPlayerModal';
import { PlayerInfoBar } from './PlayerInfoBar';

import './BattleShip.scss';

function isShootableCell(field: RowView[], x: number, y: number): boolean {
  return field[x]?.cells[y]?.state === 'empty';
}

interface BattleShipProps {
  gameView: BattleShipGameView;
  onShot?: (x: number, y: number) => void;
  perspectivePlayerId?: string;
  onBack?: () => void;
  backPending?: boolean;
}

export const BattleShip: FC<BattleShipProps> = ({ gameView, onShot, perspectivePlayerId, onBack, backPending }) => {
  const t = useTranslation();
  const [infoPlayerId, setInfoPlayerId] = useState<string | null>(null);
  const [showOwnShips, setShowOwnShips] = useState(true);
  const summary = useGameOverSummary(gameView, perspectivePlayerId);
  const handleShowOwnShipsChange = (event: ChangeEvent<HTMLInputElement>) => {
    setShowOwnShips(event.target.checked);
  };
  const handleCloseInfoModal = () => {
    setInfoPlayerId(null);
  };

  if (gameView.status !== 'IN_PROGRESS') {
    return (
      <GameOver
        outcome={summary.outcome}
        winner={summary.winnerName}
        hasWinner={summary.hasWinner}
        stats={summary.stats}
        onBack={onBack}
        backPending={backPending}
      />
    );
  }

  const currentPlayer = gameView.players.find((player) => player.id === gameView.currentTurnPlayerId);
  const infoPlayer = gameView.players.find((player) => player.id === infoPlayerId);
  const player1 = gameView.players[0];
  const player2 = gameView.players[1];
  const { ownField, enemyField } = gameView;
  const isPlayerTurn = perspectivePlayerId === undefined || gameView.currentTurnPlayerId === perspectivePlayerId;
  const canShoot =
    onShot !== undefined && gameView.currentTurnPlayerId !== null && currentPlayer?.isPC !== true && isPlayerTurn;
  const isPerspectiveTurn =
    perspectivePlayerId !== undefined
      ? gameView.currentTurnPlayerId === perspectivePlayerId
      : gameView.currentTurnPlayerId === player1.id;
  const isEnemyTurn =
    currentPlayer?.isPC === true || (perspectivePlayerId !== undefined && currentPlayer?.id !== perspectivePlayerId);
  const turnOwner: TurnIndicatorOwner = isEnemyTurn ? 'enemy' : 'player';
  const shootOwn = canShoot && !isPerspectiveTurn;
  const shootEnemy = canShoot && isPerspectiveTurn;
  const handleOwnShot = shootOwn
    ? (x: number, y: number) => {
        if (isShootableCell(ownField, x, y)) onShot?.(x, y);
      }
    : undefined;
  const handleEnemyShot = shootEnemy
    ? (x: number, y: number) => {
        if (isShootableCell(enemyField, x, y)) onShot?.(x, y);
      }
    : undefined;

  return (
    <>
      <div className="battle-ship">
        <PlayerInfoForm player={player1} active={player1.id === gameView.currentTurnPlayerId} position="left" />
        <div className="battle-ship__main">
          <PlayerInfoBar
            players={gameView.players}
            activePlayerId={gameView.currentTurnPlayerId}
            turnOwner={turnOwner}
            onInfoClick={setInfoPlayerId}
          />
          <div className="board-pair-wrap">
            <div className="board-pair">
              <BoardSection
                title={t('game.battle.yourField')}
                playerID="own"
                field={ownField}
                showShips={showOwnShips}
                onCellClick={shootOwn ? handleOwnShot : undefined}
                headerRight={
                  <Checkbox
                    className="board-show-ships"
                    label={t('game.battle.showShips')}
                    checked={showOwnShips}
                    onChange={handleShowOwnShipsChange}
                  />
                }
              />
              <BoardSection
                title={t('game.battle.enemyField')}
                playerID="enemy"
                field={enemyField}
                showShips={false}
                onCellClick={shootEnemy ? handleEnemyShot : undefined}
              />
            </div>
          </div>
        </div>
        <PlayerInfoForm player={player2} active={player2.id === gameView.currentTurnPlayerId} position="right" />
      </div>
      {infoPlayer && (
        <InfoPlayerModal
          player={infoPlayer}
          active={infoPlayer.id === gameView.currentTurnPlayerId}
          position={infoPlayer.id === player1.id ? 'left' : 'right'}
          onClose={handleCloseInfoModal}
        />
      )}
    </>
  );
};
