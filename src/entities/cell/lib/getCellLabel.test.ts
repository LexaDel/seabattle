import { describe, expect, it } from 'vitest';

import { getCellLabel } from './getCellLabel';

describe('getCellLabel', () => {
  it('builds a label from the column letter and row number', () => {
    expect(getCellLabel(0, 0)).toBe('Клетка А1');
    expect(getCellLabel(2, 5)).toBe('Клетка Е3');
    expect(getCellLabel(8, 8)).toBe('Клетка И9');
  });

  it('falls back to numeric column labels outside the alphabet', () => {
    expect(getCellLabel(0, 12)).toBe('Клетка 131');
  });
});
