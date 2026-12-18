import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PodiumCard } from './PodiumCard';

describe('PodiumCard', () => {
  it('renders podium data', () => {
    render(<PodiumCard medal="🥇" avatar={<span>A</span>} name="Player" rating="3120" caption="68%" />);

    expect(screen.getByText('Player')).toBeTruthy();
    expect(screen.getByText('3120')).toBeTruthy();
    expect(screen.getByText('68%')).toBeTruthy();
  });

  it('supports first place modifier', () => {
    const { container } = render(<PodiumCard medal="🥇" avatar={<span>A</span>} name="Player" rating="1" first />);
    expect(container.firstElementChild?.className).toContain('ui-podium-card--first');
  });
});
