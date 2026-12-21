import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { TurnIndicator } from './TurnIndicator';

describe('TurnIndicator', () => {
  it('renders player turn', () => {
    render(<TurnIndicator owner="player">Ваш ход</TurnIndicator>);

    const indicator = screen.getByText('Ваш ход').closest('.ui-turn-indicator');
    expect(indicator?.className).toContain('ui-turn-indicator--player');
  });

  it('renders enemy turn', () => {
    render(<TurnIndicator owner="enemy">Ход противника</TurnIndicator>);

    const indicator = screen.getByText('Ход противника').closest('.ui-turn-indicator');
    expect(indicator?.className).toContain('ui-turn-indicator--enemy');
  });

  it('renders a compact dot without a label', () => {
    const { container } = render(<TurnIndicator owner="player" variant="dot" />);

    const indicator = container.querySelector('.ui-turn-indicator');

    expect(indicator?.className).toContain('ui-turn-indicator--player');
    expect(indicator?.className).toContain('ui-turn-indicator--dot');
    expect(container.querySelector('.ui-turn-indicator__label')).toBeNull();
  });
});
