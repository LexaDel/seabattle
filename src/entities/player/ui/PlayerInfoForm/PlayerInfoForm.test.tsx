import { createFleetView } from '@/test/fleetTestUtils';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PlayerInfoForm } from './PlayerInfoForm';

describe('PlayerInfoForm', () => {
  it('renders player name, stats table and the grouped fleet list', () => {
    const { container } = render(
      <PlayerInfoForm
        player={{
          name: 'Alice',
          kills: 2,
          misses: 5,
          hits: 12,
          accuracy: 60,
          fleet: {
            total: 2,
            remaining: 2,
            ships: [
              { id: 0, size: 1, sunk: false },
              { id: 9, size: 4, sunk: false },
            ],
          },
        }}
        active
        position="left"
      />,
    );

    expect(screen.getByText('Alice')).toBeTruthy();
    expect(container.querySelector('.player-name__turn .ui-turn-indicator')).toBeTruthy();
    expect(screen.getByLabelText('Статистика игрока Alice')).toBeTruthy();
    expect(screen.getByText('Попаданий')).toBeTruthy();
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('Промахов')).toBeTruthy();
    expect(screen.getByText('5')).toBeTruthy();
    expect(screen.getByText('Точность')).toBeTruthy();
    expect(screen.getByText('60%')).toBeTruthy();
    expect(screen.getByText('На плаву: 2 из 2')).toBeTruthy();

    const items = Array.from(container.querySelectorAll('.ship-tray__item'));
    expect(items.map((item) => item.getAttribute('aria-label'))).toEqual([
      '4-палубный: 1 корабль, на плаву',
      '1-палубный: 1 корабль, на плаву',
    ]);
    expect(items.map((item) => item.querySelector('.ship-tray__count')?.textContent)).toEqual(['1 ×', '1 ×']);
  });

  it('shows grouped alive and sunk ships without exposing damage', () => {
    const { container } = render(
      <PlayerInfoForm
        player={{
          name: 'Alice',
          kills: 0,
          misses: 0,
          fleet: {
            total: 4,
            remaining: 2,
            ships: [
              { id: 9, size: 4, sunk: false },
              { id: 8, size: 3, sunk: false },
              { id: 7, size: 3, sunk: true },
              { id: 1, size: 1, sunk: true },
            ],
          },
        }}
        active={false}
        position="left"
      />,
    );

    const items = Array.from(container.querySelectorAll('.ship-tray__item'));
    expect(items.map((item) => item.getAttribute('aria-label'))).toEqual([
      '4-палубный: 1 корабль, на плаву',
      '3-палубный: 2 корабля, на плаву: 1, потоплен: 1',
      '1-палубный: 1 корабль, потоплен',
    ]);
    expect(container.querySelectorAll('.ship-tray__deck')).toHaveLength(8);
    expect(container.querySelectorAll('.ship-tray__deck--lost')).toHaveLength(1);
    expect(screen.getByText('Потоплен')).toBeTruthy();
    expect(screen.queryByText(/Повреждён/)).toBeNull();
  });

  it('hides unresolved enemy ships behind a grouped placeholder', () => {
    render(
      <PlayerInfoForm
        player={{
          name: 'Bob',
          kills: 1,
          misses: 4,
          fleet: createFleetView({
            total: 10,
            remaining: 8,
            ships: [
              { id: 9, size: 4, sunk: true },
              { id: 7, size: 3, sunk: true },
            ],
          }),
        }}
        active={false}
        position="right"
      />,
    );

    expect(screen.getByText('На плаву: 8 из 10')).toBeTruthy();
    expect(screen.getByLabelText('Неизвестных кораблей соперника: 8 на плаву')).toBeTruthy();
    expect(screen.getByText('Корабли соперника')).toBeTruthy();
    expect(screen.getByText('8 ×')).toBeTruthy();
    expect(screen.getByLabelText('4-палубный: 1 корабль, потоплен')).toBeTruthy();
    expect(screen.getByLabelText('3-палубный: 1 корабль, потоплен')).toBeTruthy();
    expect(screen.queryByText('2-палубный')).toBeNull();
    expect(screen.queryByText('1-палубный')).toBeNull();
  });

  it('marks the active player and applies the position class', () => {
    const { container } = render(
      <PlayerInfoForm player={{ name: 'player', kills: 0, misses: 0 }} active position="right" />,
    );

    expect(container.firstElementChild?.className).toBe('player-info-container active right');
  });

  it('does not mark an inactive player as active', () => {
    const { container } = render(
      <PlayerInfoForm player={{ name: 'player', kills: 0, misses: 0 }} active={false} position="left" />,
    );

    expect(container.firstElementChild?.className).toBe('player-info-container left');
    expect(container.querySelector('.player-name__turn .ui-turn-indicator')).toBeNull();
  });

  it('marks a computer player', () => {
    const { container } = render(
      <PlayerInfoForm player={{ name: 'computer', kills: 0, misses: 0, isPC: true }} active={false} position="right" />,
    );

    expect(container.querySelector('.player-name')?.className).toBe('player-name computer');
  });

  it('omits the fleet block when fleet data is absent', () => {
    const { container } = render(
      <PlayerInfoForm player={{ name: 'player', kills: 0, misses: 0 }} active={false} position="left" />,
    );

    expect(container.querySelector('.player-ships')).toBeNull();
  });
});
