export { Field, Row } from './ui';
export type { FieldProps, RowProps, RowView } from './ui';
export type { FieldPreview } from './model';

export {
  canPlaceShip,
  checkCoordinate,
  createField,
  fillRandom,
  ORIENTATION,
  placeShip,
  SIZE_FIELD,
} from '@seabattle/game-core';
export { markSunkShips } from './lib';
export type { RandomFn, Row as RowModel } from '@seabattle/game-core';
