import * as React from "react";
import { useEffect, useRef, useState } from "react";
import Field from "./Field";
import { SIZE_FIELD, GAME_OVER, STATUS, STEP_TIME, GAME_MODE, COMPUTER_NAME, listOfShip } from "../constants/Constants";
import { History as HistoryModel, PlayerInfo } from "../definition/Model";
import { Player } from "../controls/Player";
import { createField, createShips, fillRandom, calculateCoordinate, checkCoordinate } from "../utils/Utils";
import { Cell as CellModel, Row as RowModel } from "../definition/Model";
import { CELL_STATE } from "../constants/Constants";
import { PlayerInfoForm } from './PlayerInfoForm';

interface BattleShipProps {
    players: string[];
    gameMode: string;
}

interface State {
    [name: string]: PlayerInfo | string | undefined;
    gameState: string;
    message?: string;
    status: string;
    winner?: string;
}

interface PlyResult {
    gameState: string;
    message: string;
    player: PlayerInfo;
    winner: string;
}

function getPlayerNames(players: string[]): string[] {
    const names = [...players];
    if (names.length === 1) {
        names.push(COMPUTER_NAME);
    }
    return names;
}

function createInitialState(playersProp: string[]): State {
    const fieldP1 = createField(SIZE_FIELD);
    const fieldP2 = createField(SIZE_FIELD);
    const shipsP1 = createShips(listOfShip);
    const shipsP2 = createShips(listOfShip);
    const history: HistoryModel = { steps: [] };
    const players = getPlayerNames(playersProp);
    const isPC = playersProp.length === 1;

    // TODO: вынести в создание или поля или игрока
    fillRandom(fieldP1, shipsP1);
    fillRandom(fieldP2, shipsP2);
    const player1 = new Player(players[0], fieldP2, history, shipsP1);
    const player2 = new Player(players[1], fieldP1, history, shipsP2, isPC);

    return {
        gameState: players[0],
        status: STATUS.ATTACK,
        ...player1.getUser(),
        ...player2.getUser()
    };
}

function ply(cell: CellModel, player: PlayerInfo, currentGameState: string): PlyResult {
    let message = "";
    let winner = "";
    let gameState = currentGameState;

    if (cell.ship !== -1) {
        cell.state = CELL_STATE.HIT;
        const ship = player.ships.get(cell.ship);
        const deathShip = ship && ship.hit();
        if (deathShip) {
            player.kills++;
            cell.highlight = false;
            player.ships.delete(cell.ship);
            message = "Убил";
            if (player.ships.size === 0) {
                message = "Игра окончена";
                gameState = GAME_OVER;
                winner = player.name;
            }
        } else {
            cell.highlight = false;
            message = "Попал";
        }
    } else {
        cell.state = CELL_STATE.MISS;
        cell.highlight = false;
        player.misses++;
        message = "Промахнулся";
    }

    return {
        gameState,
        message,
        player,
        winner
    };
}

function highlight(x: number, y: number, field: RowModel[]): void {
    if ((x >= 0 && x < SIZE_FIELD) && (y >= 0 && y < SIZE_FIELD)) {
        field[x].cells[y].highlight = field[x].cells[y].state === CELL_STATE.EMPTY;
    }
}

function highlightRiskCells(field: RowModel[], cell: CellModel): void {
    if (cell.state === CELL_STATE.HIT) {
        const { x, y } = cell;
        highlight(x + 1, y, field);
        highlight(x - 1, y, field);
        highlight(x, y + 1, field);
        highlight(x, y - 1, field);
    }
}

export function BattleShip({ players: playersProp, gameMode }: BattleShipProps) {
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
            timersRef.current = timersRef.current.filter(id => id !== timer);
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

        applyState(previous => ({
            ...previous,
            gameState: result.gameState,
            [currentState.gameState]: result.player,
            message: result.message,
            status: STATUS.SHOW,
            winner: result.winner
        }));

        // Shows field for 5 seconds and pass the move to the next player.
        if (result.gameState !== GAME_OVER) {
            scheduleTimeout(() => {
                const turn = queuePlayers.shift();
                if (turn !== undefined) {
                    queuePlayers.push(turn);
                }
                const nextGameState = queuePlayers[0];

                applyState(previous => ({
                    ...previous,
                    gameState: nextGameState,
                    message: `Ходит ${nextGameState}`,
                    status: STATUS.ATTACK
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
                <PlayerInfoForm player={player1} active={player1.name === state.gameState} position={"left"} />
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
                <PlayerInfoForm player={player2} active={player2.name === state.gameState} position={"right"} />
            </React.Fragment>
        );
    }

    return (
        <div className="game-over">
            <h1> Игра окончена </h1>
            <div>Победил {state.winner}</div>
        </div>
    );
}
