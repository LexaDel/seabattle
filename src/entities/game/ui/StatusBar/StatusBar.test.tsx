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

  it('keeps the hint slot reserved when hint is omitted', () => {
    render(
      <StatusBar>
        <StatusBarStat label="Ходов" value={12} />
      </StatusBar>,
    );

    const hint = document.querySelector('.ui-status-bar__hint');

    expect(hint).toBeTruthy();
    expect(hint?.classList.contains('ui-status-bar__hint--empty')).toBe(true);
    expect(hint?.getAttribute('aria-hidden')).toBe('true');
    expect(hint?.textContent).toBe('');
  });
});
