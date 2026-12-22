import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { PlacementScreen } from './PlacementScreen';

const StatefulPlacementScreen = () => {
  const [players, setPlayers] = useState(['Player 1', 'Player 2']);
  return <PlacementScreen players={players} onPlayersChange={setPlayers} onReady={vi.fn()} />;
};

describe('PlacementScreen', () => {
  it('renders placement screen and starts battle', async () => {
    const user = userEvent.setup();
    const onReady = vi.fn();
    const onPlayersChange = vi.fn();

    render(<PlacementScreen players={['Player 1']} onPlayersChange={onPlayersChange} onReady={onReady} />);

    expect(screen.getByRole('heading', { name: 'Расстановка кораблей' })).toBeTruthy();
    expect(screen.getByLabelText('Имя игрока')).toBeTruthy();
    expect(screen.getByText('Корабли')).toBeTruthy();
    expect(screen.getByText('4-палубный')).toBeTruthy();
    expect(screen.getByText('1-палубный')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Авторасстановка' }) as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getByRole('button', { name: 'Очистить' }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByRole('button', { name: /Поворот/ })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Начать бой' }));

    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it('edits player names', async () => {
    const user = userEvent.setup();

    render(<StatefulPlacementScreen />);

    const firstName = screen.getByLabelText('Игрок 1') as HTMLInputElement;
    await user.clear(firstName);
    await user.type(firstName, 'Alice');

    expect((screen.getByLabelText('Игрок 1') as HTMLInputElement).value).toBe('Alice');
    expect((screen.getByLabelText('Игрок 2') as HTMLInputElement).value).toBe('Player 2');
  });

  it('toggles ship orientation', async () => {
    const user = userEvent.setup();

    render(<PlacementScreen players={['Player 1']} onPlayersChange={vi.fn()} onReady={vi.fn()} />);

    const rotate = screen.getByRole('button', { name: /Поворот/ });
    expect(rotate.textContent).toContain('горизонтально');

    await user.click(rotate);

    expect(screen.getByRole('button', { name: /Поворот/ }).textContent).toContain('вертикально');
  });

  it('selects and places a ship on the field', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <PlacementScreen players={['Player 1']} onPlayersChange={vi.fn()} onReady={vi.fn()} />,
    );

    await user.click(screen.getByText('4-палубный'));
    await user.click(screen.getByRole('button', { name: 'Клетка А1' }));

    expect(container.querySelectorAll('.cell[class*="ship-"]').length).toBe(4);
  });

  it('auto places and clears ships on the field', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <PlacementScreen players={['Player 1']} onPlayersChange={vi.fn()} onReady={vi.fn()} />,
    );

    const shipCells = () => container.querySelectorAll('.cell[class*="ship-"]');
    expect(shipCells().length).toBe(0);

    await user.click(screen.getByRole('button', { name: 'Авторасстановка' }));
    expect(shipCells().length).toBe(20);

    await user.click(screen.getByRole('button', { name: 'Очистить' }));
    expect(shipCells().length).toBe(0);
  });
});
