// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { CELL_STATE } from './cell/cell';
import { createField } from './field/createField';
import { highlightRiskCells } from './game/game';

describe('highlightRiskCells', () => {
  it('highlights empty cells around a hit', () => {
    const field = createField(10);
    const cell = field[5].cells[5];
    cell.state = CELL_STATE.HIT;

    highlightRiskCells(field, cell);

    expect(field[6].cells[5].highlight).toBe(true);
    expect(field[4].cells[5].highlight).toBe(true);
    expect(field[5].cells[6].highlight).toBe(true);
    expect(field[5].cells[4].highlight).toBe(true);
  });

  it('does not highlight cells that are not empty', () => {
    const field = createField(10);
    const cell = field[5].cells[5];
    cell.state = CELL_STATE.HIT;
    field[6].cells[5].state = CELL_STATE.MISS;
    field[6].cells[5].highlight = true;

    highlightRiskCells(field, cell);

    expect(field[6].cells[5].highlight).toBe(false);
  });

  it('ignores cells outside the field', () => {
    const field = createField(10);
    const cell = field[0].cells[0];
    cell.state = CELL_STATE.HIT;

    expect(() => highlightRiskCells(field, cell)).not.toThrow();
    expect(field[1].cells[0].highlight).toBe(true);
    expect(field[0].cells[1].highlight).toBe(true);
  });

  it('does nothing when the cell is not hit', () => {
    const field = createField(3);
    const cell = field[1].cells[1];

    highlightRiskCells(field, cell);

    field.forEach((row) => {
      row.cells.forEach((item) => {
        expect(item.highlight).toBe(false);
      });
    });
  });
});
