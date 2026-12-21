import type { FC } from 'react';

import { Field } from '@/entities/field';
import { StatusBar, StatusBarStat, type TurnIndicatorOwner, TurnIndicator } from '@/entities/game';
import { PlayerInfoForm } from '@/entities/player';
import { Typography } from '@/shared/ui';
import { useState } from 'react';

import type { BattleShipGameView } from '../../model';

import { getGameOverSummary, useBattleStatusStats } from '../../model';
import { GameOver } from '../GameOver';
import { BoardFrame } from './BoardFrame';
import { BoardPlayerName } from './BoardPlayerName';
import { BoardSection } from './BoardSection';
import { InfoPlayerModal } from './InfoPlayerModal';
import { PlayerInfoBar } from './PlayerInfoBar';
import { TurnLabel } from './TurnLabel';

import './BattleShip.scss';

interface BattleShipProps {
  gameView: BattleShipGameView;
  onShot?: (x: number, y: number) => void;
  perspectivePlayerId?: string;
  onBack?: () => void;
  backPending?: boolean;
}

export const BattleShip: FC<BattleShipProps> = ({ gameView, onShot, perspectivePlayerId, onBack, backPending }) => {
  const stats = useBattleStatusStats(gameView, perspectivePlayerId);
  const [infoPlayerId, setInfoPlayerId] = useState<string | null>(null);

  if (gameView.status !== 'IN_PROGRESS') {
    const summary = getGameOverSummary(gameView, perspectivePlayerId);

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
  const canShoot = onShot !== undefined && gameView.currentTurnPlayerId !== null && currentPlayer?.isPC !== true;
  const player1 = gameView.players[0];
  const player2 = gameView.players[1];
  const playerNames = gameView.players.map((player) => player.name);
  const { ownField, enemyField } = gameView;
  const hint = canShoot ? 'Кликните по полю врага, чтобы выстрелить' : undefined;
  const isEnemyTurn =
    currentPlayer?.isPC === true || (perspectivePlayerId !== undefined && currentPlayer?.id !== perspectivePlayerId);
  const turnOwner: TurnIndicatorOwner = isEnemyTurn ? 'enemy' : 'player';

  return (
    <>
      <div className="battle-ship">
        <PlayerInfoForm player={player1} active={player1.id === gameView.currentTurnPlayerId} position={'left'} />
        <div className="battle-ship__main">
          <PlayerInfoBar
            players={gameView.players}
            activePlayerId={gameView.currentTurnPlayerId}
            turnOwner={turnOwner}
            onInfoClick={setInfoPlayerId}
          />
          {ownField && enemyField ? (
            <div className="board-pair-wrap">
              <TurnIndicator owner={canShoot ? 'player' : 'enemy'} className="board-turn">
                <TurnLabel playerNames={playerNames} currentPlayerName={currentPlayer?.name} />
              </TurnIndicator>
              <div className="board-status" aria-label="Игроки">
                <BoardPlayerName name={player1.name} active={player1.id === gameView.currentTurnPlayerId} />
                <Typography as="span" variant="caption" color="muted" className="board-status__vs">
                  vs
                </Typography>
                <BoardPlayerName name={player2.name} active={player2.id === gameView.currentTurnPlayerId} />
              </div>
              <div className="board-pair">
                <BoardSection title="Ваше поле" playerID="own" field={ownField} />
                <BoardSection
                  title="Поле соперника"
                  playerID="enemy"
                  field={enemyField}
                  onCellClick={canShoot ? onShot : undefined}
                />
              </div>
            </div>
          ) : (
            <div className="board-single-wrap">
              <TurnIndicator owner={currentPlayer?.isPC ? 'enemy' : 'player'} className="board-turn">
                <TurnLabel playerNames={playerNames} currentPlayerName={currentPlayer?.name} />
              </TurnIndicator>
              <BoardFrame key={gameView.currentTurnPlayerId ?? 'bot'}>
                <Field
                  playerID={gameView.currentTurnPlayerId ?? 'bot'}
                  field={gameView.field}
                  onCellClick={canShoot ? onShot : undefined}
                />
              </BoardFrame>
            </div>
          )}
          <StatusBar className="battle-status-bar" hint={hint}>
            <StatusBarStat label="Попаданий" value={stats.hits} />
            <StatusBarStat label="Промахов" value={stats.misses} />
            {stats.accuracy !== null && <StatusBarStat label="Точность" value={`${stats.accuracy}%`} />}
          </StatusBar>
        </div>
        <PlayerInfoForm player={player2} active={player2.id === gameView.currentTurnPlayerId} position={'right'} />
      </div>
      {infoPlayer && (
        <InfoPlayerModal
          player={infoPlayer}
          active={infoPlayer.id === gameView.currentTurnPlayerId}
          position={infoPlayer.id === player1.id ? 'left' : 'right'}
          stats={stats}
          onClose={() => setInfoPlayerId(null)}
        />
      )}
    </>
  );
};
