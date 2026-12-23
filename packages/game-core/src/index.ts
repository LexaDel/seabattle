export { CELL_STATE } from './cell/cell';
export type { Cell, Coordinate } from './cell/cell';

export { canPlaceShip } from './field/canPlaceShip';
export { checkCoordinate } from './field/checkCoordinate';
export { createField } from './field/createField';
export { ORIENTATION, SIZE_FIELD } from './field/field.constants';
export type { Place, Row } from './field/field.types';
export { fillRandom } from './field/fillRandom';
export { getShipPlacement } from './field/getShipPlacement';
export type { ShipPlacement } from './field/getShipPlacement';
export { placeShip } from './field/placeShip';

export { createShips, listOfShip, Ship } from './ship/ship';
export type { IShip } from './ship/ship';

export { Player } from './player/player';
export type { History, PlayerInfo, PlayerModel, PreparedPlacement } from './player/player';

export { collectPlayerFleetShips } from './ship/fleet';
export type { FleetShipInfo } from './ship/fleet';

export { AI_DIFFICULTY, calculateCoordinate, createAiState } from './ai/ai';
export type { AiDifficulty, AiState } from './ai/ai';

export { COMPUTER_NAME, GAME_MODE, GAME_OVER, highlightRiskCells, ply, STATUS, STEP_TIME } from './game/game';
export type { PlyResult } from './game/game';

export { createRandom, random } from './random/random';
export type { RandomFn } from './random/random';

export {
  deserializeAiState,
  deserializePlayer,
  SERIALIZATION_VERSION,
  serializeAiState,
  serializePlayer,
} from './serialization/serialization';
export type { SerializedAiState, SerializedPlayer, SerializedShip } from './serialization/serialization';
