import type { CellModel } from '../entities/cell';
import type { PlayerInfo } from '../entities/player';

import { CELL_STATE } from '../entities/cell';
import { createField, SIZE_FIELD } from '../entities/field';

export function makeCell(overrides: Partial<CellModel> = {}): CellModel {
  return {
    x: 0,
    y: 0,
    state: CELL_STATE.EMPTY,
    ship: -1,
    highlight: false,
    ...overrides,
  };
}

export function makePlayerInfo(overrides: Partial<PlayerInfo> = {}): PlayerInfo {
  return {
    name: 'player',
    kills: 0,
    misses: 0,
    field: createField(SIZE_FIELD),
    history: { steps: [] },
    ships: new Map(),
    isPC: false,
    ...overrides,
  };
}
