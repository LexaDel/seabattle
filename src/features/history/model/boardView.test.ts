import { makeBoardView } from '@/test/fixtures';
import { describe, expect, it } from 'vitest';

import { boardViewToRows, getBoardSummary } from './boardView';

describe('boardView mapping and privacy shape', () => {
  it('keeps every missing coordinate of sparse opponent board as empty cell without shipId', () => {
    const revealedCells = [
      { x: 0, y: 0, state: 'sunk' as const, shipId: 1 },
      { x: 1, y: 0, state: 'miss' as const, shipId: null },
      { x: 2, y: 3, state: 'hit' as const, shipId: null },
    ];
    const rows = boardViewToRows(makeBoardView({ cells: revealedCells }));

    expect(rows).toHaveLength(10);
    expect(rows[0].cells).toHaveLength(10);

    expect(rows[0].cells[0]).toMatchObject({ x: 0, y: 0, state: 'sunk', ship: 1 });
    expect(rows[1].cells[0]).toMatchObject({ x: 1, y: 0, state: 'miss', ship: -1 });
    expect(rows[2].cells[3]).toMatchObject({ x: 2, y: 3, state: 'hit', ship: -1 });

    const flat = rows.flatMap((row) => row.cells);
    expect(flat).toHaveLength(100);
    expect(flat.filter((cell) => cell.ship >= 0)).toHaveLength(1);
    expect(flat.filter((cell) => cell.state === 'empty')).toHaveLength(97);
    for (const cell of flat) {
      if (cell.state !== 'sunk') {
        expect(cell.state).not.toBe('ship');
      }
    }
  });

  it('renders own intact ships on own full board and summarizes revealed hit/miss/sunk counts', () => {
    const fullCells = Array.from({ length: 100 }, (_, index) => ({
      x: Math.floor(index / 10),
      y: index % 10,
      state: (index < 4
        ? 'empty'
        : index === 10
          ? 'hit'
          : index === 11
            ? 'miss'
            : index === 12
              ? 'sunk'
              : index === 13
                ? 'miss'
                : 'empty') as 'empty' | 'hit' | 'miss' | 'sunk',
      shipId: index < 4 || index === 10 || index === 12 ? 1 : null,
      ...(index === 13 ? { auto: true } : {}),
    }));
    const board = makeBoardView({ cells: fullCells });

    expect(getBoardSummary(board)).toEqual({ hits: 1, misses: 1, sunk: 1 });

    const rows = boardViewToRows(board);
    expect(rows[0].cells[0].state).toBe('ship');
    expect(rows[0].cells[4].state).toBe('empty');
    expect(getBoardSummary(makeBoardView({ cells: [] }))).toEqual({ hits: 0, misses: 0, sunk: 0 });
  });
});
