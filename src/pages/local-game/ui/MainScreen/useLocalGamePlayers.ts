import { useTranslation } from '@/shared/i18n';
import { useCallback, useMemo } from 'react';

import type { LocalGameMode } from '../../model';

import { LOCAL_GAME_MODE } from '../../model';

export function useLocalGamePlayers(mode: LocalGameMode | undefined) {
  const t = useTranslation();

  const defaults = useMemo<string[]>(() => {
    if (mode === undefined) {
      return [];
    }

    return mode === LOCAL_GAME_MODE.HOT_SEAT
      ? [t('game.placement.playerN', { n: 1 }), t('game.placement.playerN', { n: 2 })]
      : [t('game.placement.playerN', { n: 1 })];
  }, [mode, t]);

  const normalize = useCallback(
    (players: string[]) =>
      defaults.map((fallback, index) => {
        const value = players[index]?.trim();
        return value ? value : fallback;
      }),
    [defaults],
  );

  return { defaults, normalize };
}
