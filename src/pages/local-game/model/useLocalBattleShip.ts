import type { State } from '@/widgets/battleship';
import type { AiDifficulty, PlayerInfo } from '@seabattle/game-core';

import { createInitialState, getPlayerNames, type PreparedPlacements } from '@/widgets/battleship';
import {
  AI_DIFFICULTY,
  calculateCoordinate,
  checkCoordinate,
  createAiState,
  GAME_MODE,
  GAME_OVER,
  highlightRiskCells,
  ply,
  STATUS,
  STEP_TIME,
} from '@seabattle/game-core';
import { useEffect, useRef, useState } from 'react';

import { createLocalGameView } from './createLocalGameView';

export function useLocalBattleShip(
  playersProp: string[],
  gameMode: string,
  difficulty: AiDifficulty = AI_DIFFICULTY.MEDIUM,
  preparedPlacements?: PreparedPlacements,
) {
  const [state, setState] = useState<State>(() => createInitialState(playersProp, undefined, preparedPlacements));
  const stateRef = useRef(state);
  const queuePlayersRef = useRef<string[] | null>(null);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const aiStateRef = useRef(createAiState(difficulty));

  if (queuePlayersRef.current === null) {
    queuePlayersRef.current = getPlayerNames(playersProp);
  }

  const applyState = (updater: (previous: State) => State) => {
    const nextState = updater(stateRef.current);
    stateRef.current = nextState;
    setState(nextState);
  };

  const scheduleTimeout = (callback: () => void, delay: number) => {
    const timer = setTimeout(() => {
      timersRef.current = timersRef.current.filter((id) => id !== timer);
      callback();
    }, delay);
    timersRef.current.push(timer);
  };

  useEffect(() => {
    return () => {
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
    };
  }, []);

  const computerStep = () => {
    scheduleTimeout(() => {
      const playerInfo = stateRef.current[stateRef.current.gameState] as PlayerInfo;
      const { x, y } = calculateCoordinate(playerInfo, aiStateRef.current);
      cellClick(x, y);
    }, 900);
  };

  const cellClick = (x: number, y: number) => {
    const currentState = stateRef.current;
    const player = currentState[currentState.gameState] as PlayerInfo;

    if (!checkCoordinate(player.field, { x, y })) return;

    const cell = player.field[x].cells[y];
    const isHit = cell.ship !== -1;
    const queuePlayers = queuePlayersRef.current!;
    const result = ply(cell, player, queuePlayers[0]);
    highlightRiskCells(player.field, cell);

    applyState((previous) => ({
      ...previous,
      gameState: result.gameState,
      [currentState.gameState]: result.player,
      message: result.message,
      status: STATUS.SHOW,
      winner: result.winner,
    }));

    if (result.gameState !== GAME_OVER) {
      scheduleTimeout(() => {
        let nextGameState: string;

        if (isHit) {
          nextGameState = queuePlayers[0];
        } else {
          const turn = queuePlayers.shift();
          if (turn !== undefined) {
            queuePlayers.push(turn);
          }
          nextGameState = queuePlayers[0];
        }

        applyState((previous) => ({
          ...previous,
          gameState: nextGameState,
          message: `Turn: ${nextGameState}`,
          status: STATUS.ATTACK,
        }));

        if (gameMode === GAME_MODE.USER_VS_PC && (stateRef.current[nextGameState] as PlayerInfo).isPC) {
          computerStep();
        }
      }, STEP_TIME);
    }
  };

  const currentPlayer = state[state.gameState] as PlayerInfo;
  const onShot = state.status === STATUS.ATTACK && !currentPlayer.isPC ? cellClick : undefined;
  const [player1Name] = getPlayerNames(playersProp);
  const perspectivePlayerId = gameMode === GAME_MODE.USER_VS_USER ? state.gameState : player1Name;

  return {
    gameView: createLocalGameView(state, playersProp, perspectivePlayerId),
    onShot,
    perspectivePlayerId,
    state,
  };
}
