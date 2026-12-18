import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { WinRateRing } from './WinRateRing';

describe('WinRateRing', () => {
  it('renders value, label and legend', () => {
    render(
      <WinRateRing
        percent={57.8}
        label="Винрейт"
        legend={[
          { color: 'var(--accent-cyan-fg)', label: 'Победы — 74' },
          { color: 'var(--accent-coral-fg)', label: 'Поражения — 50' },
        ]}
      />,
    );

    expect(screen.getByText('57.8%')).toBeTruthy();
    expect(screen.getAllByText('Винрейт').length).toBeGreaterThan(0);
    expect(screen.getByText('Победы — 74')).toBeTruthy();
    expect(screen.getByText('Поражения — 50')).toBeTruthy();
  });
});
