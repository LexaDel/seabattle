import type { State } from '@/widgets/battleship';
import type { AiDifficulty, PlayerInfo } from '@seabattle/game-core';

import { useAuthTokens, useAuthorizedRequest } from '@/features/auth';
import { buildAiMatchReport, reportAiMatch } from '@/features/history';
import { ApiError } from '@/shared/api';
import { getPlayerNames } from '@/widgets/battleship';
import { AI_DIFFICULTY, GAME_MODE, GAME_OVER } from '@seabattle/game-core';
import { useEffect, useRef } from 'react';

interface UseReportLocalAiMatchOptions {
  state?: State;
  players: string[];
  gameMode: string;
  difficulty?: AiDifficulty;
}

/**
 * Persists a finished local match against the computer to the verified user's server history.
 * Best-effort background write: never blocks or unmounts the game screen and does not setState after unmount.
 * Server idempotency is keyed by clientMatchId, so StrictMode/remount retries never create duplicates.
 */
export function useReportLocalAiMatch({
  state,
  players,
  gameMode,
  difficulty = AI_DIFFICULTY.MEDIUM,
}: UseReportLocalAiMatchOptions): void {
  const { tokens } = useAuthTokens();
  const authorizedRequest = useAuthorizedRequest();
  const startedAtMsRef = useRef<number>(0);
  const clientMatchIdRef = useRef<string | null>(null);
  const reportedRef = useRef(false);

  useEffect(() => {
    if (startedAtMsRef.current === 0) {
      startedAtMsRef.current = Date.now();
      clientMatchIdRef.current = crypto.randomUUID();
    }
  }, []);

  useEffect(() => {
    if (reportedRef.current || tokens === null || gameMode !== GAME_MODE.USER_VS_PC || state?.gameState !== GAME_OVER) {
      return;
    }

    const [humanName, aiName] = getPlayerNames(players);
    const humanEntry = state[humanName] as PlayerInfo | undefined;
    const aiEntry = state[aiName] as PlayerInfo | undefined;
    const winnerName = typeof state.winner === 'string' ? state.winner : '';

    if (!humanEntry || !aiEntry || (winnerName !== humanName && winnerName !== aiName)) {
      return;
    }

    reportedRef.current = true;
    if (startedAtMsRef.current === 0) {
      startedAtMsRef.current = Date.now();
    }
    const clientMatchId = clientMatchIdRef.current ?? crypto.randomUUID();
    const payload = buildAiMatchReport({
      clientMatchId,
      difficulty,
      startedAt: new Date(startedAtMsRef.current).toISOString(),
      finishedAt: new Date().toISOString(),
      result: winnerName === humanName ? 'win' : 'loss',
      youShooter: humanEntry,
      youOwnFieldSource: aiEntry,
      aiShooter: aiEntry,
      aiOwnFieldSource: humanEntry,
    });
    const send = () => authorizedRequest((accessToken) => reportAiMatch(accessToken, payload));

    void send().catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 0) {
        void send().catch(() => {});
      }
    });
  }, [state, gameMode, difficulty, players, tokens, authorizedRequest]);
}
