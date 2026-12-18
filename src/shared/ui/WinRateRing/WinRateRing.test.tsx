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

    expect(screen.getAllByText('57.8%').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Винрейт').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Победы — 74').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Поражения — 50').length).toBeGreaterThan(0);
    expect(screen.getByRole('table', { name: 'Винрейт' })).toBeTruthy();
  });
});
