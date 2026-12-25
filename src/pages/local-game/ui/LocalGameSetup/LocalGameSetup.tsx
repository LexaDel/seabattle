import type { PreparedPlacement } from '@seabattle/game-core';
import type { FC, ReactNode } from 'react';

import { useRichTranslation, useTranslation } from '@/shared/i18n';
import { HandoffScreen } from '@/widgets/handoff';
import { useState } from 'react';

import type { AiDifficulty } from '../../model';
import type { LocalGameMode } from '../../model';

import { LOCAL_GAME_MODE, LOCAL_GAME_SETUP_STEP } from '../../model';
import { useLocalGameSetup } from '../../model/useLocalGameSetup';
import { DifficultySelect } from '../DifficultySelect';
import { PlacementScreen } from '../PlacementScreen';

const richTags = {
  active: (chunks: ReactNode) => <strong>{chunks}</strong>,
  next: (chunks: ReactNode) => <strong>{chunks}</strong>,
};

interface LocalGameSetupProps {
  initialMode: LocalGameMode;
  players: string[];
  onPlayersChange: (players: string[]) => void;
  onStartBattle: (
    difficulty: AiDifficulty | undefined,
    placements: { player1?: PreparedPlacement; player2?: PreparedPlacement },
  ) => void;
}

export const LocalGameSetup: FC<LocalGameSetupProps> = ({ initialMode, players, onPlayersChange, onStartBattle }) => {
  const t = useTranslation();
  const rich = useRichTranslation();
  const setup = useLocalGameSetup({
    initialMode,
    onOnlineLobby: () => {},
    onExit: () => {},
  });
  const [placements, setPlacements] = useState<{ player1?: PreparedPlacement; player2?: PreparedPlacement }>({});
  const [placingPlayerIndex, setPlacingPlayerIndex] = useState(0);
  const [showHandoff, setShowHandoff] = useState(false);

  const handleSelectDifficulty = (difficulty: AiDifficulty) => {
    setup.selectDifficulty(difficulty);
  };

  const handlePlacementReady = (placement: PreparedPlacement) => {
    if (initialMode === LOCAL_GAME_MODE.HOT_SEAT && placingPlayerIndex === 0) {
      setPlacements({ player1: placement });
      setShowHandoff(true);
      return;
    }

    if (initialMode === LOCAL_GAME_MODE.HOT_SEAT) {
      const next = { ...placements, player2: placement };
      setPlacements(next);
      setup.completeSetup();
      onStartBattle(setup.difficulty ?? undefined, next);
      return;
    }

    const next = { player1: placement };
    setPlacements(next);
    setup.completeSetup();
    onStartBattle(setup.difficulty ?? undefined, next);
  };

  if (setup.step === LOCAL_GAME_SETUP_STEP.DIFFICULTY) {
    return <DifficultySelect onSelect={handleSelectDifficulty} />;
  }

  if (setup.step === LOCAL_GAME_SETUP_STEP.PLACEMENT) {
    const isHotSeat = initialMode === LOCAL_GAME_MODE.HOT_SEAT;
    const activePlayerName = isHotSeat
      ? (players[placingPlayerIndex] ?? t('game.placement.playerN', { n: placingPlayerIndex + 1 }))
      : (players[0] ?? t('game.placement.playerN', { n: 1 }));
    const nextPlayerName = players[1] ?? t('game.placement.playerN', { n: 2 });

    if (isHotSeat && showHandoff) {
      return (
        <HandoffScreen
          title={t('game.setup.handoff.title')}
          description={rich('game.setup.handoff.description', {
            activeName: activePlayerName,
            nextName: nextPlayerName,
            ...richTags,
          })}
          progressItems={[
            { label: t('game.setup.handoff.progress.ready', { name: activePlayerName }), done: true },
            { label: t('game.setup.handoff.progress.placing', { name: nextPlayerName }), done: false },
          ]}
          confirmLabel={t('game.setup.handoff.confirm', { name: nextPlayerName })}
          onConfirm={() => {
            setShowHandoff(false);
            setPlacingPlayerIndex(1);
          }}
        />
      );
    }

    return (
      <PlacementScreen
        key={placingPlayerIndex}
        players={[activePlayerName]}
        onPlayersChange={(nextPlayers) => {
          const nextName = nextPlayers[0] ?? '';
          if (isHotSeat) {
            const next = [...players];
            next[placingPlayerIndex] = nextName;
            onPlayersChange(next);
          } else {
            onPlayersChange([nextName]);
          }
        }}
        onReady={handlePlacementReady}
      />
    );
  }

  return null;
};
