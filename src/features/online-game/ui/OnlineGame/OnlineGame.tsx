import type { PlayerGameView } from '@seabattle/game-protocol';
import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Button, Typography } from '@/shared/ui';
import { BattleShip } from '@/widgets/battleship';

import { useOnlineGameView } from '../../model';

import './OnlineGame.scss';

interface OnlineGameProps {
  view: PlayerGameView;
  currentUserId: string;
  onShot?: (x: number, y: number) => void;
  onBack: () => void;
  backPending?: boolean;
}

export const OnlineGame: FC<OnlineGameProps> = ({ view, currentUserId, onShot, onBack, backPending = false }) => {
  const t = useTranslation();
  const gameView = useOnlineGameView(view, currentUserId);
  const currentPlayer = view.game.players.find((player) => player.id === currentUserId);
  const isMyTurn = view.game.currentTurnUserId === currentUserId;

  return (
    <div className="online-game">
      <div className="online-game-header">
        <Button size="small" disabled={backPending} aria-busy={backPending} onClick={onBack}>
          {backPending ? t('online.game.backPending') : t('online.game.back')}
        </Button>
        <div className="online-game-session">
          <Typography as="span" variant="small" weight="bold" color="inherit">
            {t('online.game.you', { name: currentPlayer?.displayName ?? '' })}
          </Typography>
          <Typography as="span" variant="small" weight="bold" color="inherit" role="status">
            {isMyTurn ? t('online.game.yourTurn') : t('online.game.opponentTurn')}
          </Typography>
        </div>
      </div>
      <div className="online-game-content">
        <BattleShip
          gameView={gameView}
          onShot={onShot}
          perspectivePlayerId={currentUserId}
          onBack={onBack}
          backPending={backPending}
        />
      </div>
    </div>
  );
};
