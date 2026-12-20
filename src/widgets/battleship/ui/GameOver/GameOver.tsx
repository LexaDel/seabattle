import type { FC, MouseEvent } from 'react';

import { Button, Typography } from '@/shared/ui';
import clsx from 'clsx';
import { useEffect, useId, useRef } from 'react';

import type { GameOverOutcome, GameOverStat } from '../../model';

import './GameOver.scss';

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const MEDALS: Record<GameOverOutcome, string> = {
  win: '🏆',
  loss: '⚓',
  neutral: '⚓',
};

const handleBackdropMouseDown = (event: MouseEvent<HTMLDivElement>) => {
  if (event.target === event.currentTarget) {
    event.preventDefault();
  }
};

const handleBackdropClick = (event: MouseEvent<HTMLDivElement>) => {
  if (event.target === event.currentTarget) {
    event.stopPropagation();
  }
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
  const dialogRef = useRef<HTMLDivElement>(null);
  const backButtonRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const subtitleId = useId();

  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    backButtonRef.current?.focus();

    return () => {
      if (previouslyFocused !== null && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        return;
      }

      if (event.key !== 'Tab') {
        return;
      }

      const dialog = dialogRef.current;

      if (dialog === null) {
        return;
      }

      const focusableElements = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));

      if (focusableElements.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      const activeElement = document.activeElement;

      if (event.shiftKey) {
        if (activeElement === firstElement || !dialog.contains(activeElement)) {
          event.preventDefault();
          lastElement.focus();
        }
      } else if (activeElement === lastElement || !dialog.contains(activeElement)) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const title = outcome === 'win' ? 'Победа!' : outcome === 'loss' ? 'Поражение' : 'Игра окончена';
  const subtitle =
    winner !== undefined
      ? `Победил ${winner}`
      : hasWinner
        ? 'Победитель неизвестен'
        : 'Завершён без победителя';

  return (
    <div
      className={clsx('game-over', `game-over--${outcome}`)}
      onMouseDown={handleBackdropMouseDown}
      onClick={handleBackdropClick}
    >
      <div
        ref={dialogRef}
        className="game-over__card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitleId}
        tabIndex={-1}
      >
        <div className="game-over__medal" aria-hidden="true">
          {MEDALS[outcome]}
        </div>
        <Typography as="h2" id={titleId} variant="h1" className="game-over__title">
          {title}
        </Typography>
        <Typography as="p" id={subtitleId} variant="body" color="secondary" className="game-over__subtitle">
          {subtitle}
        </Typography>
        {stats.length > 0 && (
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
        )}
        <div className="game-over__actions">
          <Button
            ref={backButtonRef}
            variant="primary"
            className="game-over__action"
            disabled={backPending}
            aria-busy={backPending || undefined}
            onClick={onBack}
          >
            {backPending ? 'Выходим…' : 'В меню'}
          </Button>
        </div>
      </div>
    </div>
  );
};
