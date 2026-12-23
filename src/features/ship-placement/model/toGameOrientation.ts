import { ORIENTATION } from '@seabattle/game-core';

/**
 * The game-core field is indexed as `field[x].cells[y]`, where `x` is the
 * displayed row and `y` is the displayed column. Its ORIENTATION values are
 * therefore transposed relative to the visual board orientation.
 */
export function toGameOrientation(orientation: ORIENTATION): ORIENTATION {
  return orientation === ORIENTATION.HORIZONTAL ? ORIENTATION.VERTICAL : ORIENTATION.HORIZONTAL;
}
