import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StatusBar } from './index';

describe('StatusBar', () => {
  it('renders stats and hint', () => {
    render(
      <StatusBar hint="Кликните по полю врага">
        <span>Ходов: 12</span>
        <span>Попаданий: 5</span>
      </StatusBar>,
    );

    expect(screen.getByText('Ходов: 12')).toBeTruthy();
    expect(screen.getByText('Попаданий: 5')).toBeTruthy();
    expect(screen.getByText('Кликните по полю врага')).toBeTruthy();
  });

  it('keeps the hint slot reserved when hint is omitted', () => {
    render(
      <StatusBar>
        <span>Ходов: 12</span>
      </StatusBar>,
    );

    const hint = document.querySelector('.ui-status-bar__hint');

    expect(hint).toBeTruthy();
    expect(hint?.classList.contains('ui-status-bar__hint--empty')).toBe(true);
    expect(hint?.getAttribute('aria-hidden')).toBe('true');
    expect(hint?.textContent).toBe('');
  });
});
