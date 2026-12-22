import type { AiDifficulty, AiState } from '../ai/ai';
import type { Coordinate } from '../cell/cell';
import type { Row } from '../field/field.types';
import type { History, PlayerInfo } from '../player/player';

import { AI_DIFFICULTY } from '../ai/ai';
import { ORIENTATION } from '../field/field.constants';
import { Ship } from '../ship/ship';

export const SERIALIZATION_VERSION = 1;

export interface SerializedShip {
  id: number;
  size: number;
  health: number;
}

export interface SerializedPlayer {
  version: number;
  name: string;
  kills: number;
  misses: number;
  field: Row[];
  history: History;
  ships: SerializedShip[];
  isPC: boolean;
}

export interface SerializedAiState {
  version: number;
  steps: Coordinate[];
  hits: Coordinate[];
  orientation?: ORIENTATION;
  difficulty?: AiDifficulty;
}

/**
 * Serializes a `PlayerInfo` snapshot into a plain JSON-safe object.
 * Clones all nested data so the snapshot does not share state with the running game.
 */
export function serializePlayer(player: PlayerInfo): SerializedPlayer {
  const ships = Array.from(player.ships, ([id, ship]) => ({
    id,
    size: ship.getSize(),
    health: ship.getHealth(),
  }));

  return {
    version: SERIALIZATION_VERSION,
    name: player.name,
    kills: player.kills,
    misses: player.misses,
    field: cloneField(player.field),
    history: cloneHistory(player.history),
    ships,
    isPC: player.isPC,
  };
}

/**
 * Restores a `PlayerInfo` from a serialized snapshot.
 * All returned collections are cloned again so the original snapshot stays intact.
 */
export function deserializePlayer(data: SerializedPlayer): PlayerInfo {
  if (data.version !== SERIALIZATION_VERSION) {
    throw new Error(`Unsupported player snapshot version: ${data.version}, expected ${SERIALIZATION_VERSION}`);
  }

  const ships = new Map<number, Ship>();
  data.ships.forEach(({ id, size, health }) => {
    if (size <= 0 || health < 0 || health > size) {
      throw new Error(`Invalid ship snapshot: id=${id}, size=${size}, health=${health}`);
    }
    ships.set(id, new Ship(size, health));
  });

  return {
    name: data.name,
    kills: data.kills,
    misses: data.misses,
    field: cloneField(data.field),
    history: cloneHistory(data.history),
    ships,
    isPC: data.isPC,
  };
}

/**
 * Serializes an `AiState` snapshot into a plain JSON-safe object.
 */
export function serializeAiState(aiState: AiState): SerializedAiState {
  const serialized: SerializedAiState = {
    version: SERIALIZATION_VERSION,
    steps: aiState.steps.map(cloneCoordinate),
    hits: aiState.hits.map(cloneCoordinate),
    difficulty: aiState.difficulty,
  };

  if (aiState.orientation !== undefined) {
    serialized.orientation = aiState.orientation;
  }

  return serialized;
}

/**
 * Restores an `AiState` from a serialized snapshot.
 */
export function deserializeAiState(data: SerializedAiState): AiState {
  if (data.version !== SERIALIZATION_VERSION) {
    throw new Error(`Unsupported AI snapshot version: ${data.version}, expected ${SERIALIZATION_VERSION}`);
  }

  const orientation = data.orientation;
  if (orientation !== undefined && orientation !== ORIENTATION.HORIZONTAL && orientation !== ORIENTATION.VERTICAL) {
    throw new Error(`Invalid AI orientation: ${orientation}`);
  }

  const difficulty = data.difficulty ?? AI_DIFFICULTY.MEDIUM;
  if (difficulty !== AI_DIFFICULTY.EASY && difficulty !== AI_DIFFICULTY.MEDIUM && difficulty !== AI_DIFFICULTY.HARD) {
    throw new Error(`Invalid AI difficulty: ${difficulty}`);
  }

  const restored: AiState = {
    difficulty,
    steps: data.steps.map(cloneCoordinate),
    hits: data.hits.map(cloneCoordinate),
  };

  if (orientation !== undefined) {
    restored.orientation = orientation;
  }

  return restored;
}

function cloneCoordinate({ x, y }: Coordinate): Coordinate {
  return { x, y };
}

function cloneField(field: Row[]): Row[] {
  return field.map((row) => ({
    x: row.x,
    cells: row.cells.map((cell) => ({ ...cell })),
  }));
}

function cloneHistory(history: History): History {
  return {
    steps: history.steps.map(cloneCoordinate),
  };
}
