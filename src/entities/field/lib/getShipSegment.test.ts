import { describe, expect, it } from 'vitest';

import { getShipSegment } from './getShipSegment';

const empty = (x: number, y: number) => ({ x, y, state: 'empty', ship: -1, highlight: false });
const ship = (x: number, y: number, id: number, state = 'ship') => ({ x, y, state, ship: id, highlight: false });

// Real field convention: field[x].cells[y] = cell(x,y), where x is the row and y is the column.
const makeField = () => {
  // 4-cell horizontal ship id=1 at x=0, y=0..3
  // 3-cell vertical ship id=2 at y=5, x=0..2
  // single ship id=3 at x=2, y=0
  return [
    {
      x: 0,
      cells: [ship(0, 0, 1), ship(0, 1, 1), ship(0, 2, 1), ship(0, 3, 1), empty(0, 4), ship(0, 5, 2)],
    },
    {
      x: 1,
      cells: [empty(1, 0), empty(1, 1), empty(1, 2), empty(1, 3), empty(1, 4), ship(1, 5, 2)],
    },
    {
      x: 2,
      cells: [ship(2, 0, 3), empty(2, 1), empty(2, 2), empty(2, 3), empty(2, 4), ship(2, 5, 2)],
    },
  ];
};

describe('getShipSegment', () => {
  it('returns null for empty cell', () => {
    expect(getShipSegment(makeField(), 2, 1)).toBeNull();
  });

  it('detects horizontal start/middle/end', () => {
    const field = makeField();
    expect(getShipSegment(field, 0, 0)).toEqual({ orientation: 'horizontal', segment: 'start' });
    expect(getShipSegment(field, 0, 1)).toEqual({ orientation: 'horizontal', segment: 'middle' });
    expect(getShipSegment(field, 0, 2)).toEqual({ orientation: 'horizontal', segment: 'middle' });
    expect(getShipSegment(field, 0, 3)).toEqual({ orientation: 'horizontal', segment: 'end' });
  });

  it('detects vertical start/middle/end', () => {
    const field = makeField();
    expect(getShipSegment(field, 0, 5)).toEqual({ orientation: 'vertical', segment: 'start' });
    expect(getShipSegment(field, 1, 5)).toEqual({ orientation: 'vertical', segment: 'middle' });
    expect(getShipSegment(field, 2, 5)).toEqual({ orientation: 'vertical', segment: 'end' });
  });

  it('detects single ship', () => {
    expect(getShipSegment(makeField(), 2, 0)).toEqual({ orientation: 'single', segment: 'single' });
  });

  it('treats hit/sunk cells as ship segments', () => {
    const field = makeField();
    field[0].cells[1] = { x: 0, y: 1, state: 'hit', ship: 1, highlight: false };
    expect(getShipSegment(field, 0, 1)).toEqual({ orientation: 'horizontal', segment: 'middle' });
  });

  it('handles ships on field edges', () => {
    const field = [
      { x: 0, cells: [ship(0, 0, 1), ship(0, 1, 1), empty(0, 2)] },
      { x: 1, cells: [empty(1, 0), empty(1, 1), empty(1, 2)] },
      { x: 2, cells: [empty(2, 0), empty(2, 1), ship(2, 2, 2)] },
    ];

    expect(getShipSegment(field, 0, 0)).toEqual({ orientation: 'horizontal', segment: 'start' });
    expect(getShipSegment(field, 0, 1)).toEqual({ orientation: 'horizontal', segment: 'end' });
    expect(getShipSegment(field, 2, 2)).toEqual({ orientation: 'single', segment: 'single' });
  });

  it('does not merge adjacent cells that belong to different ships', () => {
    // Two different ships placed next to each other horizontally (invalid in game rules, but segment calc must stay local)
    const field = [
      { x: 0, cells: [ship(0, 0, 1), empty(0, 1)] },
      { x: 1, cells: [empty(1, 0), empty(1, 1)] },
    ];

    field[0].cells[1] = ship(0, 1, 2);

    expect(getShipSegment(field, 0, 0)).toEqual({ orientation: 'single', segment: 'single' });
    expect(getShipSegment(field, 0, 1)).toEqual({ orientation: 'single', segment: 'single' });
  });
});
