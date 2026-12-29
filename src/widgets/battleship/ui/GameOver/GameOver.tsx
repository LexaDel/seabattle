import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Modal, ModalActions, ModalContent, ModalHeader, Typography } from '@/shared/ui';
import clsx from 'clsx';
import { useId, useRef } from 'react';

import type { GameOverOutcome, GameOverStat } from '../../model';

import './GameOver.scss';

const MEDALS: Record<GameOverOutcome, string> = {
  win: '🏆',
  loss: '💥',
  neutral: '⚓',
};

export interface GameOverProps {
  outcome?: GameOverOutcome;
  winner?: string;
  hasWinner?: boolean;
  stats?: GameOverStat[];
  onBack?: () => void;
  backPending?: boolean;
}

export const GameOver: FC<GameOverProps> = ({
  outcome = 'neutral',
  winner,
  hasWinner = winner !== undefined,
  stats = [],
  onBack,
  backPending = false,
}) => {
  const t = useTranslation();
  const backButtonRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const subtitleId = useId();

  const title =
    outcome === 'win'
      ? t('game.gameOver.win')
      : outcome === 'loss'
        ? t('game.gameOver.loss')
        : t('game.gameOver.finished');
  const subtitle =
    winner !== undefined
      ? t('game.gameOver.winner', { name: winner })
      : hasWinner
        ? t('game.gameOver.winnerUnknown')
        : t('game.gameOver.noWinner');

  return (
    <Modal
      className={clsx('game-over', `game-over--${outcome}`)}
      dialogClassName="game-over__card"
      ariaLabelledBy={titleId}
      ariaDescribedBy={subtitleId}
      closeOnEscape={false}
      closeOnBackdropClick={false}
      initialFocusRef={backButtonRef}
    >
      <div className="game-over__medal" aria-hidden="true">
        {MEDALS[outcome]}
      </div>

      <ModalHeader
        title={title}
        id={titleId}
        titleVariant="h1"
        description={subtitle}
        descriptionId={subtitleId}
        className="game-over__header"
      />

      {stats.length > 0 && (
        <ModalContent className="game-over__body">
          <div className="game-over__stats">
            {stats.map((stat) => (
              <div key={stat.label} className="game-over__stat">
                <Typography as="div" variant="caption" className="game-over__stat-label">
                  {stat.label}
                </Typography>
                <Typography as="div" variant="h3" color="inherit" className="game-over__stat-value">
                  {stat.value}
                </Typography>
              </div>
            ))}
          </div>
        </ModalContent>
      )}

      <ModalActions
        align="center"
        primaryAction={{
          label: backPending ? t('game.gameOver.backPending') : t('game.gameOver.back'),
          onClick: onBack,
          disabled: backPending,
          busy: backPending,
          ref: backButtonRef,
          className: 'game-over__action',
        }}
      />
    </Modal>
  );
};
