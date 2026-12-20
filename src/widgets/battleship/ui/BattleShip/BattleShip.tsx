import type { FC } from 'react';

import { Field } from '@/entities/field';
import { PlayerInfoForm } from '@/entities/player';
import { Typography } from '@/shared/ui';

import type { BattleShipGameView } from '../../model';

import { GameOver } from '../GameOver';

import './BattleShip.scss';

interface BattleShipProps {
  gameView: BattleShipGameView;
  onShot?: (x: number, y: number) => void;
}

export const BattleShip: FC<BattleShipProps> = ({ gameView, onShot }) => {
  if (gameView.status !== 'IN_PROGRESS') {
    const winner = gameView.players.find((player) => player.id === gameView.winnerId);

    return <GameOver winner={winner?.name} />;
  }

  const currentPlayer = gameView.players.find((player) => player.id === gameView.currentTurnPlayerId);
  const canShoot = onShot !== undefined && gameView.currentTurnPlayerId !== null && currentPlayer?.isPC !== true;
  const player1 = gameView.players[0];
  const player2 = gameView.players[1];

  const board =
    gameView.ownField !== undefined && gameView.enemyField !== undefined ? (
      <div className="board-pair-wrap">
        <div className="board-status" aria-label="Игроки">
          <Typography as="p" variant="small" weight="semibold" color={player1.id === gameView.currentTurnPlayerId ? 'primary' : 'muted'} className="board-status__name">
            {player1.name}
          </Typography>
          <Typography as="span" variant="caption" color="muted" className="board-status__vs">
            vs
          </Typography>
          <Typography as="p" variant="small" weight="semibold" color={player2.id === gameView.currentTurnPlayerId ? 'primary' : 'muted'} className="board-status__name">
            {player2.name}
          </Typography>
        </div>
        <div className="board-pair">
          <section>
            <Typography as="h2" variant="h3" className="board-title">
              Ваше поле
            </Typography>
            <div className="board">
              <div className="flipper">
                <div className="front">
                  <Field playerID="own" field={gameView.ownField} />
                </div>
              </div>
            </div>
          </section>
          <section>
            <Typography as="h2" variant="h3" className="board-title">
              Поле соперника
            </Typography>
            <div className="board">
              <div className="flipper">
                <div className="front">
                  <Field playerID="enemy" field={gameView.enemyField} onCellClick={canShoot ? onShot : undefined} />
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    ) : (
      <div className="board">
        <div className="flipper">
          <div className="front">
            <Field
              playerID={gameView.currentTurnPlayerId ?? 'bot'}
              field={gameView.field}
              onCellClick={canShoot ? onShot : undefined}
            />
          </div>
        </div>
      </div>
    );

  return (
    <>
      <PlayerInfoForm player={player1} active={player1.id === gameView.currentTurnPlayerId} position={'left'} />
      {board}
      <PlayerInfoForm player={player2} active={player2.id === gameView.currentTurnPlayerId} position={'right'} />
    </>
  );
};
