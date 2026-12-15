import type { FC } from 'react';

import * as React from 'react';
import { useEffect, useRef, useState } from 'react';

import type { PlayerInfo } from '../../../../entities/player';
import type { State } from '../../model/createInitialState';

import { checkCoordinate, Field } from '../../../../entities/field';
import {
  calculateCoordinate,
  COMPUTER_NAME,
  GAME_MODE,
  GAME_OVER,
  highlightRiskCells,
  ply,
  STATUS,
  STEP_TIME,
} from '../../../../entities/game';
import { PlayerInfoForm } from '../../../../entities/player';
import { createInitialState, getPlayerNames } from '../../model/createInitialState';

import './BattleShip.scss';

interface BattleShipProps {
  players: string[];
  gameMode: string;
}

export const BattleShip: FC<BattleShipProps> = ({ players: playersProp, gameMode }) => {
  const [state, setState] = useState<State>(() => createInitialState(playersProp));
  const stateRef = useRef(state);
  const queuePlayersRef = useRef<string[] | null>(null);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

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
      const { x, y } = calculateCoordinate(playerInfo);
      cellClick(x, y);
    }, 900);
  };

  const cellClick = (x: number, y: number) => {
    const currentState = stateRef.current;
    const player = currentState[currentState.gameState] as PlayerInfo;

    if (!checkCoordinate(player.field, { x, y })) return;

    const cell = player.field[x].cells[y];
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

    // Shows field for 5 seconds and pass the move to the next player.
    if (result.gameState !== GAME_OVER) {
      scheduleTimeout(() => {
        const turn = queuePlayers.shift();
        if (turn !== undefined) {
          queuePlayers.push(turn);
        }
        const nextGameState = queuePlayers[0];

        applyState((previous) => ({
          ...previous,
          gameState: nextGameState,
          message: `Ходит ${nextGameState}`,
          status: STATUS.ATTACK,
        }));

        if (gameMode === GAME_MODE.USER_VS_PC && (stateRef.current[nextGameState] as PlayerInfo).isPC) {
          computerStep();
        }
      }, STEP_TIME);
    }
  };

  if (state.gameState !== GAME_OVER) {
    const player = state[state.gameState] as PlayerInfo;
    const field = player.field;
    const status = state.status;
    const player1 = state[playersProp[0]] as PlayerInfo;
    const playerName = playersProp.length === 1 ? COMPUTER_NAME : playersProp[1];
    const player2 = state[playerName] as PlayerInfo;

    return (
      <React.Fragment>
        <PlayerInfoForm player={player1} active={player1.name === state.gameState} position={'left'} />
        <div className="board">
          <div className="flipper">
            <div className="front">
              <Field
                playerID={state.gameState}
                field={field}
                onCellClick={status === STATUS.ATTACK && !player.isPC ? cellClick : undefined}
              />
            </div>
          </div>
        </div>
        <PlayerInfoForm player={player2} active={player2.name === state.gameState} position={'right'} />
      </React.Fragment>
    );
  }

  return (
    <div className="game-over">
      <h1> Игра окончена </h1>
      <div>Победил {state.winner}</div>
    </div>
  );
};
