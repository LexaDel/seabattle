import type { PlayerGameView } from '@seabattle/game-protocol';
import type { FC } from 'react';

import { Button } from '@/shared/ui/Button';

import { BattleShip } from '../../../../widgets/battleship';
import { useOnlineGameView } from '../../model/useOnlineGameView';

import './OnlineGame.scss';

interface OnlineGameProps {
  view: PlayerGameView;
  currentUserId: string;
  onShot?: (x: number, y: number) => void;
  onBack: () => void;
}

export const OnlineGame: FC<OnlineGameProps> = ({ view, currentUserId, onShot, onBack }) => {
  const gameView = useOnlineGameView(view, currentUserId);
  const currentPlayer = view.game.players.find((player) => player.id === currentUserId);
  const isMyTurn = view.game.currentTurnUserId === currentUserId;

  return (
    <div className="online-game">
      <div className="online-game-header">
        <Button size="small" onClick={onBack}>
          ← На главную
        </Button>
        <div className="online-game-session">
          <span>Вы: {currentPlayer?.displayName}</span>
          <span role="status">{isMyTurn ? 'Ваш ход' : 'Ход соперника'}</span>
        </div>
      </div>
      <div className="online-game-content">
        <BattleShip gameView={gameView} onShot={onShot} />
      </div>
    </div>
  );
};
