import { describe, expect, it } from 'vitest';

import { markSunkShips } from './markSunkShips';

describe('markSunkShips', () => {
  it('marks all hit cells of a fully sunk ship as sunk', () => {
    const field = [
      {
        x: 0,
        cells: [
          { x: 0, y: 0, state: 'hit', ship: 1, highlight: false },
          { x: 1, y: 0, state: 'hit', ship: 1, highlight: false },
          { x: 2, y: 0, state: 'empty', ship: -1, highlight: false },
        ],
      },
    ];

    const result = markSunkShips(field);

    expect(result[0].cells[0].state).toBe('sunk');
    expect(result[0].cells[1].state).toBe('sunk');
    expect(result[0].cells[2].state).toBe('empty');
  });

  it('keeps hit cells when ship is not fully sunk', () => {
    const field = [
      {
        x: 0,
        cells: [
          { x: 0, y: 0, state: 'hit', ship: 1, highlight: false },
          { x: 1, y: 0, state: 'ship', ship: 1, highlight: false },
        ],
      },
    ];

    const result = markSunkShips(field);

    expect(result[0].cells[0].state).toBe('hit');
    expect(result[0].cells[1].state).toBe('ship');
  });

  it('does not mutate the original field', () => {
    const field = [
      {
        x: 0,
        cells: [{ x: 0, y: 0, state: 'hit', ship: 1, highlight: false }],
      },
    ];

    const result = markSunkShips(field);

    expect(result).not.toBe(field);
    expect(result[0]).not.toBe(field[0]);
    expect(result[0].cells[0]).not.toBe(field[0].cells[0]);
    expect(field[0].cells[0].state).toBe('hit');
  });

  it('returns the same field when there are no sunk ships', () => {
    const field = [
      {
        x: 0,
        cells: [
          { x: 0, y: 0, state: 'hit', ship: 1, highlight: false },
          { x: 1, y: 0, state: 'ship', ship: 1, highlight: false },
          { x: 2, y: 0, state: 'empty', ship: -1, highlight: false },
        ],
      },
    ];

    const result = markSunkShips(field);

    expect(result).toBe(field);
  });
});
