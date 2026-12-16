import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { GameOver } from './GameOver';

describe('GameOver', () => {
  it('shows the winner', () => {
    const { container } = render(<GameOver winner="Alice" />);

    expect(container.firstElementChild?.className).toBe('game-over');
    expect(screen.getByText('Игра окончена')).toBeTruthy();
    expect(screen.getByText('Победил Alice')).toBeTruthy();
  });

  it('renders without a winner', () => {
    render(<GameOver />);

    expect(screen.getByText(/Победил/)).toBeTruthy();
  });
});
