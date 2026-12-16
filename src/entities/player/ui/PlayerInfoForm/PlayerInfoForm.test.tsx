import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { makePlayerInfo } from '../../../../test/factories';
import { Ship } from '../../../ship';
import { PlayerInfoForm } from './PlayerInfoForm';

describe('PlayerInfoForm', () => {
  it('renders player name, score and remaining ships', () => {
    const player = makePlayerInfo({
      name: 'Alice',
      kills: 2,
      misses: 5,
      ships: new Map([
        [0, new Ship(1)],
        [1, new Ship(3)],
      ]),
    });
    const { container } = render(<PlayerInfoForm player={player} active position="left" />);

    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.getByText('Убито: 2')).toBeTruthy();
    expect(screen.getByText('Промахов: 5')).toBeTruthy();
    expect(screen.getByText(/Кораблей осталось: 2/)).toBeTruthy();

    const shipForms = Array.from(container.querySelectorAll('.player-ships > div'));
    expect(shipForms.map((ship) => ship.className)).toEqual(['ship1', 'ship3']);
  });

  it('marks the active player and applies the position class', () => {
    const { container } = render(<PlayerInfoForm player={makePlayerInfo()} active position="right" />);

    expect(container.firstElementChild?.className).toBe('player-info-container active right');
  });

  it('does not mark an inactive player as active', () => {
    const { container } = render(<PlayerInfoForm player={makePlayerInfo()} active={false} position="left" />);

    expect(container.firstElementChild?.className).toBe('player-info-container left');
  });

  it('marks a computer player', () => {
    const { container } = render(
      <PlayerInfoForm player={makePlayerInfo({ isPC: true })} active={false} position="right" />,
    );

    expect(container.querySelector('.player-name')?.className).toBe('player-name computer');
  });
});
