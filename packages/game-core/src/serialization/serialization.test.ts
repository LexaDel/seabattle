// @vitest-environment node
import { describe, expect, it } from 'vitest';

import type { AiState, PlayerInfo } from '../index';

import {
  calculateCoordinate,
  CELL_STATE,
  createAiState,
  createField,
  createRandom,
  createShips,
  fillRandom,
  GAME_OVER,
  listOfShip,
  ORIENTATION,
  Player,
  ply,
  SERIALIZATION_VERSION,
  Ship,
  SIZE_FIELD,
} from '../index';
import { deserializeAiState, deserializePlayer, serializeAiState, serializePlayer } from './serialization';

function createPlayerInfo(name = 'player', seed = 1): PlayerInfo {
  const field = createField(SIZE_FIELD);
  const ships = createShips(listOfShip);
  fillRandom(field, ships, createRandom(seed));
  const player = new Player(name, field, { steps: [] }, ships);
  return player.getUser()[name];
}

function createGame(seed: number, rngSeed: number) {
  return {
    ai: createAiState(),
    player: createPlayerInfo('player', seed),
    rng: createRandom(rngSeed),
  };
}

describe('player serialization', () => {
  it('serializes and deserializes a player preserving all mutable state', () => {
    const field = createField(SIZE_FIELD);
    field[0].cells[0].ship = 0;
    field[1].cells[0].ship = 0;
    field[0].cells[0].state = CELL_STATE.HIT;
    field[0].cells[0].highlight = true;

    const ships = new Map<number, Ship>([
      [0, new Ship(2, 1)],
      [1, new Ship(1)],
    ]);

    const player: PlayerInfo = {
      name: 'Alice',
      field,
      history: {
        steps: [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
        ],
      },
      isPC: false,
      kills: 2,
      misses: 3,
      ships,
    };

    const serialized = serializePlayer(player);
    const json = JSON.parse(JSON.stringify(serialized));

    expect(json.version).toBe(SERIALIZATION_VERSION);
    expect(json.ships).toEqual([
      { id: 0, size: 2, health: 1 },
      { id: 1, size: 1, health: 1 },
    ]);
    expect(json.history).toEqual({
      steps: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ],
    });

    const restored = deserializePlayer(json);

    expect(restored.name).toBe('Alice');
    expect(restored.kills).toBe(2);
    expect(restored.misses).toBe(3);
    expect(restored.isPC).toBe(false);
    expect(restored.field).toEqual(field);
    expect(restored.history).toEqual(player.history);
    expect(restored.ships).toBeInstanceOf(Map);
    expect(restored.ships.size).toBe(2);
    expect(restored.ships.get(0)).toBeInstanceOf(Ship);
    expect(restored.ships.get(0)!.getSize()).toBe(2);
    expect(restored.ships.get(0)!.getHealth()).toBe(1);
    expect(restored.ships.get(0)!.hit()).toBe(true);
    expect(restored.ships.get(1)!.getHealth()).toBe(1);
  });

  it('snapshot does not share mutable state with the original player', () => {
    const player = createPlayerInfo('Bob', 7);
    const snapshot = serializePlayer(player);
    const ship = player.ships.get(0)!;
    const originalSize = ship.getSize();

    ship.hit();
    player.kills = 99;
    player.field[0].cells[0].state = CELL_STATE.MISS;
    player.history.steps.push({ x: 5, y: 5 });

    expect(snapshot.kills).toBe(0);
    expect(snapshot.field[0].cells[0].state).toBe(CELL_STATE.EMPTY);
    expect(snapshot.ships[0].health).toBe(originalSize);
    expect(snapshot.history.steps).toHaveLength(0);
  });

  it('restored player does not share mutable state with the snapshot or original', () => {
    const player = createPlayerInfo('Carol', 9);
    const snapshot = serializePlayer(player);
    const restored = deserializePlayer(snapshot);

    restored.field[0].cells[0].state = CELL_STATE.MISS;
    restored.history.steps.push({ x: 7, y: 7 });
    restored.ships.get(0)!.hit();
    restored.kills = 42;

    expect(player.field[0].cells[0].state).toBe(CELL_STATE.EMPTY);
    expect(player.history.steps).toHaveLength(0);
    expect(player.ships.get(0)!.getHealth()).toBe(player.ships.get(0)!.getSize());
    expect(player.kills).toBe(0);

    expect(snapshot.field[0].cells[0].state).toBe(CELL_STATE.EMPTY);
    expect(snapshot.history.steps).toHaveLength(0);
    expect(snapshot.ships[0].health).toBe(snapshot.ships[0].size);
    expect(snapshot.kills).toBe(0);
  });

  it('throws on unsupported player snapshot version', () => {
    const snapshot = serializePlayer(createPlayerInfo());
    expect(() => deserializePlayer({ ...snapshot, version: 0 })).toThrow(/Unsupported player snapshot version/);
  });

  it('throws on invalid ship snapshot', () => {
    const snapshot = serializePlayer(createPlayerInfo());

    expect(() => deserializePlayer({ ...snapshot, ships: [{ id: 0, size: 0, health: 0 }] })).toThrow(
      /Invalid ship snapshot/,
    );
    expect(() => deserializePlayer({ ...snapshot, ships: [{ id: 0, size: 2, health: -1 }] })).toThrow(
      /Invalid ship snapshot/,
    );
    expect(() => deserializePlayer({ ...snapshot, ships: [{ id: 0, size: 2, health: 3 }] })).toThrow(
      /Invalid ship snapshot/,
    );
  });
});

describe('AI state serialization', () => {
  it('serializes and deserializes a non-trivial AI state', () => {
    const aiState: AiState = {
      difficulty: 'medium',
      hits: [{ x: 2, y: 2 }],
      orientation: ORIENTATION.HORIZONTAL,
      steps: [
        { x: 1, y: 2 },
        { x: 3, y: 2 },
      ],
    };

    const serialized = serializeAiState(aiState);
    const json = JSON.parse(JSON.stringify(serialized));
    const restored = deserializeAiState(json);

    expect(json.version).toBe(SERIALIZATION_VERSION);
    expect(json.difficulty).toBe('medium');
    expect(restored).toEqual(aiState);
    expect(restored.steps).not.toBe(aiState.steps);
    expect(restored.hits).not.toBe(aiState.hits);
  });

  it('defaults missing difficulty to medium for backward compatibility', () => {
    const restored = deserializeAiState({
      version: SERIALIZATION_VERSION,
      hits: [],
      steps: [],
    });

    expect(restored.difficulty).toBe('medium');
  });

  it('handles AI state without orientation', () => {
    const aiState = createAiState();
    aiState.steps.push({ x: 1, y: 1 });

    const restored = deserializeAiState(serializeAiState(aiState));

    expect(restored.orientation).toBeUndefined();
    expect(restored.steps).toEqual([{ x: 1, y: 1 }]);
  });

  it('throws on invalid orientation', () => {
    expect(() =>
      deserializeAiState({
        version: SERIALIZATION_VERSION,
        hits: [],
        steps: [],
        orientation: 'diagonal' as ORIENTATION,
      }),
    ).toThrow(/Invalid AI orientation/);
  });

  it('throws on unsupported AI snapshot version', () => {
    expect(() => deserializeAiState({ version: 0, hits: [], steps: [] })).toThrow(/Unsupported AI snapshot version/);
  });
});

describe('game isolation', () => {
  it('keeps two games isolated from each other', () => {
    const gameA = createGame(1, 100);
    const gameB = createGame(1, 100);

    const snapshotB = serializePlayer(gameB.player);
    const snapshotAiB = serializeAiState(gameB.ai);

    for (let i = 0; i < 10; i++) {
      const { x, y } = calculateCoordinate(gameA.player, gameA.ai, gameA.rng);
      ply(gameA.player.field[x].cells[y], gameA.player, gameA.player.name);
    }

    expect(serializePlayer(gameB.player)).toEqual(snapshotB);
    expect(serializeAiState(gameB.ai)).toEqual(snapshotAiB);
    expect(serializePlayer(gameA.player)).not.toEqual(snapshotB);
  });

  it('restored game continues identically to the original', () => {
    const original = createGame(5, 500);
    const restored = {
      ai: deserializeAiState(serializeAiState(original.ai)),
      player: deserializePlayer(serializePlayer(original.player)),
    };

    const rngA = createRandom(999);
    const rngB = createRandom(999);

    for (let i = 0; i < 30; i++) {
      const coordA = calculateCoordinate(original.player, original.ai, rngA);
      const coordB = calculateCoordinate(restored.player, restored.ai, rngB);
      expect(coordB).toEqual(coordA);

      const resultA = ply(original.player.field[coordA.x].cells[coordA.y], original.player, original.player.name);
      const resultB = ply(restored.player.field[coordB.x].cells[coordB.y], restored.player, restored.player.name);

      expect(resultB.message).toBe(resultA.message);
      expect(resultB.winner).toBe(resultA.winner);

      if (resultA.gameState === GAME_OVER) {
        break;
      }
    }

    expect(serializePlayer(restored.player)).toEqual(serializePlayer(original.player));
    expect(serializeAiState(restored.ai)).toEqual(serializeAiState(original.ai));
  });
});
