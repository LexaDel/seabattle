import { CELL_STATE, createField, createShips, fillRandom, listOfShip, SIZE_FIELD } from '@seabattle/game-core';
import { describe, expect, it } from 'vitest';

import type { GameWithPlayers } from '../game/game.service.js';

import { applyShot, createBattle } from './room.battle.js';
import { createRoomMeta } from './room.model.js';
import { toPreparedPlacement } from './room.placement.js';
import { buildPlayerGameView } from './room.view.js';

const PLAYER1_SHIPS = [
  { id: 9, x: 0, y: 0, orientation: 'horizontal' as const },
  { id: 7, x: 5, y: 0, orientation: 'horizontal' as const },
  { id: 8, x: 0, y: 2, orientation: 'horizontal' as const },
  { id: 4, x: 5, y: 2, orientation: 'horizontal' as const },
  { id: 5, x: 8, y: 2, orientation: 'horizontal' as const },
  { id: 6, x: 0, y: 4, orientation: 'vertical' as const },
  { id: 0, x: 3, y: 5, orientation: 'horizontal' as const },
  { id: 1, x: 6, y: 6, orientation: 'horizontal' as const },
  { id: 2, x: 9, y: 9, orientation: 'horizontal' as const },
  { id: 3, x: 3, y: 9, orientation: 'horizontal' as const },
];

const PLAYER2_SHIPS = [
  { id: 9, x: 6, y: 0, orientation: 'horizontal' as const },
  { id: 7, x: 0, y: 0, orientation: 'horizontal' as const },
  { id: 8, x: 0, y: 2, orientation: 'horizontal' as const },
  { id: 4, x: 5, y: 2, orientation: 'horizontal' as const },
  { id: 5, x: 8, y: 2, orientation: 'horizontal' as const },
  { id: 6, x: 0, y: 4, orientation: 'vertical' as const },
  { id: 0, x: 3, y: 5, orientation: 'horizontal' as const },
  { id: 1, x: 6, y: 6, orientation: 'horizontal' as const },
  { id: 2, x: 9, y: 9, orientation: 'horizontal' as const },
  { id: 3, x: 4, y: 9, orientation: 'horizontal' as const },
];

function fixedRng(): number {
  return 0.5;
}

function createGameMeta(): ReturnType<typeof createRoomMeta> {
  const game: GameWithPlayers = {
    id: 'game-1',
    roomCode: 'ABC23456',
    player1Id: 'user-1',
    player2Id: 'user-2',
    winnerId: null,
    status: 'IN_PROGRESS',
    startedAt: new Date(),
    finishedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
    player1: { id: 'user-1', email: 'host@example.com', displayName: 'Host' },
    player2: { id: 'user-2', email: 'guest@example.com', displayName: 'Guest' },
    winner: null,
  };
  const meta = createRoomMeta(game);
  meta.ready.set('user-1', true);
  meta.ready.set('user-2', true);

  return meta;
}

describe('buildPlayerGameView', () => {
  it('reveals the own fleet to the viewer and hides the opponent fleet', () => {
    const meta = createGameMeta();
    const player1Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER1_SHIPS });
    const player2Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER2_SHIPS });

    meta.battle = createBattle(meta.game, player1Placement, player2Placement);

    const player1View = buildPlayerGameView(meta, 'user-1');
    const player2View = buildPlayerGameView(meta, 'user-2');

    expect(player1View.ownField.rows[0].cells[0].ship).toBe(9);
    expect(player1View.ownField.rows[1].cells[0].ship).toBe(9);
    expect(player1View.enemyField.rows.flatMap((row) => row.cells).every((cell) => cell.ship === -1)).toBe(true);

    expect(player2View.ownField.rows[6].cells[0].ship).toBe(9);
    expect(player2View.ownField.rows[7].cells[0].ship).toBe(9);
    expect(player2View.enemyField.rows.flatMap((row) => row.cells).every((cell) => cell.ship === -1)).toBe(true);
  });

  it('shows the opponent fleet only through sunk ships', () => {
    const meta = createGameMeta();
    const player1Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER1_SHIPS });
    const player2Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER2_SHIPS });

    meta.battle = createBattle(meta.game, player1Placement, player2Placement);

    const opponent = meta.battle.players.get('user-2')!;
    const shipCell = opponent.field[0].cells[0];
    shipCell.state = CELL_STATE.HIT;
    const ship = opponent.ships.get(shipCell.ship)!;
    for (let index = 0; index < ship.getSize(); index += 1) {
      ship.hit();
    }

    const player2View = buildPlayerGameView(meta, 'user-2');

    expect(player2View.enemyField.rows[0].cells[0].ship).toBe(shipCell.ship);
    expect(player2View.enemyField.rows[0].cells[0].state).toBe('sunk');
  });

  it('exposes cells disabled around a sunk ship as misses', () => {
    const meta = createGameMeta();
    const player1Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER1_SHIPS });
    const player2Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER2_SHIPS });

    meta.battle = createBattle(meta.game, player1Placement, player2Placement);
    applyShot(meta, 'user-1', { x: 3, y: 5 });

    const shooterView = buildPlayerGameView(meta, 'user-1');
    const opponentView = buildPlayerGameView(meta, 'user-2');

    expect(shooterView.enemyField.rows[3].cells[4].state).toBe('miss');
    expect(shooterView.enemyField.rows[3].cells[6].state).toBe('miss');
    expect(shooterView.enemyField.rows[3].cells[7].state).toBe('empty');
    expect(opponentView.ownField.rows[3].cells[4].state).toBe('miss');
  });
});

describe('createBattle with random fill', () => {
  it('keeps each player fleet on their own side in the resulting view', () => {
    const meta = createGameMeta();
    const player1Field = createField(SIZE_FIELD);
    const player1Ships = createShips(listOfShip);
    fillRandom(player1Field, player1Ships, fixedRng);
    const player2Field = createField(SIZE_FIELD);
    const player2Ships = createShips(listOfShip);
    fillRandom(player2Field, player2Ships, fixedRng);

    meta.battle = createBattle(
      meta.game,
      { field: player1Field, ships: player1Ships },
      { field: player2Field, ships: player2Ships },
    );

    const player1View = buildPlayerGameView(meta, 'user-1');

    expect(player1View.ownField.rows.flatMap((row) => row.cells).filter((cell) => cell.ship !== -1)).toHaveLength(20);
    expect(player1View.enemyField.rows.flatMap((row) => row.cells).filter((cell) => cell.ship !== -1)).toHaveLength(0);
  });
});
