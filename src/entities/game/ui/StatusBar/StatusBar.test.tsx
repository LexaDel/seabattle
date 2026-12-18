import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StatusBar, StatusBarStat } from './index';

describe('StatusBar', () => {
  it('renders stats and hint', () => {
    render(
      <StatusBar hint="Кликните по полю врага">
        <StatusBarStat label="Ходов" value={12} />
        <StatusBarStat label="Попаданий" value={5} />
      </StatusBar>,
    );

    expect(screen.getByText('Ходов:')).toBeTruthy();
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('Попаданий:')).toBeTruthy();
    expect(screen.getByText('Кликните по полю врага')).toBeTruthy();
  });
});
