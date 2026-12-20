import { describe, expect, it } from 'vitest';

import { getShipSegment } from './getShipSegment';

const makeField = () => {
  // 4x1 horizontal ship at y=0, x=0..3; single ship at y=2,x=0; vertical at x=5,y=0..2
  const empty = (x: number, y: number) => ({ x, y, state: 'empty', ship: -1, highlight: false });
  const ship = (x: number, y: number, id: number, state = 'ship') => ({ x, y, state, ship: id, highlight: false });
  return [
    { x: 0, cells: [ship(0, 0, 1), ship(1, 0, 1), ship(2, 0, 1), ship(3, 0, 1), empty(4, 0), ship(5, 0, 2)] },
    { x: 1, cells: [empty(0, 1), empty(1, 1), empty(2, 1), empty(3, 1), empty(4, 1), ship(5, 1, 2)] },
    { x: 2, cells: [ship(0, 2, 3), empty(1, 2), empty(2, 2), empty(3, 2), empty(4, 2), ship(5, 2, 2)] },
  ];
};

describe('getShipSegment', () => {
  it('returns null for empty cell', () => {
    expect(getShipSegment(makeField(), 4, 0)).toBeNull();
  });

  it('detects horizontal start/middle/end', () => {
    const field = makeField();
    expect(getShipSegment(field, 0, 0)).toEqual({ orientation: 'horizontal', segment: 'start' });
    expect(getShipSegment(field, 1, 0)).toEqual({ orientation: 'horizontal', segment: 'middle' });
    expect(getShipSegment(field, 2, 0)).toEqual({ orientation: 'horizontal', segment: 'middle' });
    expect(getShipSegment(field, 3, 0)).toEqual({ orientation: 'horizontal', segment: 'end' });
  });

  it('detects vertical start/middle/end', () => {
    const field = makeField();
    expect(getShipSegment(field, 5, 0)).toEqual({ orientation: 'vertical', segment: 'start' });
    expect(getShipSegment(field, 5, 1)).toEqual({ orientation: 'vertical', segment: 'middle' });
    expect(getShipSegment(field, 5, 2)).toEqual({ orientation: 'vertical', segment: 'end' });
  });

  it('detects single ship', () => {
    expect(getShipSegment(makeField(), 0, 2)).toEqual({ orientation: 'single', segment: 'single' });
  });

  it('treats hit/sunk cells as ship segments', () => {
    const field = makeField();
    field[0].cells[1] = { x: 1, y: 0, state: 'hit', ship: 1, highlight: false };
    expect(getShipSegment(field, 1, 0)).toEqual({ orientation: 'horizontal', segment: 'middle' });
  });

  it('handles ships on field edges', () => {
    const empty = (x: number, y: number) => ({ x, y, state: 'empty', ship: -1, highlight: false });
    const ship = (x: number, y: number, id: number) => ({ x, y, state: 'ship', ship: id, highlight: false });
    const field = [
      { x: 0, cells: [ship(0, 0, 1), ship(1, 0, 1), empty(2, 0)] },
      { x: 1, cells: [empty(0, 1), empty(1, 1), empty(2, 1)] },
      { x: 2, cells: [empty(0, 2), empty(1, 2), ship(2, 2, 2)] },
    ];

    expect(getShipSegment(field, 0, 0)).toEqual({ orientation: 'horizontal', segment: 'start' });
    expect(getShipSegment(field, 1, 0)).toEqual({ orientation: 'horizontal', segment: 'end' });
    expect(getShipSegment(field, 2, 2)).toEqual({ orientation: 'single', segment: 'single' });
  });

  it('does not merge adjacent cells that belong to different ships', () => {
    const empty = (x: number, y: number) => ({ x, y, state: 'empty', ship: -1, highlight: false });
    const ship = (x: number, y: number, id: number) => ({ x, y, state: 'ship', ship: id, highlight: false });
    // Two different ships placed next to each other horizontally (invalid in game rules, but segment calc must stay local)
    const field = [
      { x: 0, cells: [ship(0, 0, 1), ship(1, 0, 2), empty(2, 0)] },
      { x: 1, cells: [empty(0, 1), empty(1, 1), empty(2, 1)] },
    ];

    expect(getShipSegment(field, 0, 0)).toEqual({ orientation: 'single', segment: 'single' });
    expect(getShipSegment(field, 1, 0)).toEqual({ orientation: 'single', segment: 'single' });
  });
});
