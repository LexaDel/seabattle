import type { ReactNode } from 'react';

import { I18nTestProvider, LocaleSwitchButton } from '@/test/authTestUtils';
import { fireEvent, render as rtlRender, screen, waitFor } from '@testing-library/react';
const render = (ui: ReactNode) =>
  rtlRender(ui, {
    wrapper: ({ children }: { children: ReactNode }) => <I18nTestProvider>{children}</I18nTestProvider>,
  });
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { PlacementScreen } from './PlacementScreen';

type PointerInit = {
  button?: number;
  clientX?: number;
  clientY?: number;
  pointerId?: number;
  pointerType?: string;
};

function dispatchPointer(element: Element, type: string, init: PointerInit = {}): void {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(event, {
    button: 0,
    clientX: 0,
    clientY: 0,
    pointerId: 1,
    pointerType: 'mouse',
    ...init,
  });
  fireEvent(element, event);
}

function stubElementFromPoint(element: Element | null): void {
  Object.defineProperty(document, 'elementFromPoint', {
    configurable: true,
    value: vi.fn(() => element),
  });
}

const StatefulPlacementScreen = () => {
  const [players, setPlayers] = useState(['Player 1', 'Player 2']);
  return <PlacementScreen players={players} onPlayersChange={setPlayers} onReady={vi.fn()} />;
};

function renderPlacementScreen() {
  return render(<PlacementScreen players={['Player 1']} onPlayersChange={vi.fn()} onReady={vi.fn()} />);
}

describe('PlacementScreen', () => {
  it('renders placement screen and starts battle when fleet is placed', async () => {
    const user = userEvent.setup({ delay: null });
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
    expect((screen.getByRole('button', { name: 'Начать бой' }) as HTMLButtonElement).disabled).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Авторасстановка' }));
    await user.click(screen.getByRole('button', { name: 'Начать бой' }));

    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it('edits player names', async () => {
    const user = userEvent.setup({ delay: null });

    render(<StatefulPlacementScreen />);

    const firstName = screen.getByLabelText('Player 1') as HTMLInputElement;
    await user.clear(firstName);
    await user.type(firstName, 'Alice');

    expect((screen.getByLabelText('Player 1') as HTMLInputElement).value).toBe('Alice');
    expect((screen.getByLabelText('Player 2') as HTMLInputElement).value).toBe('Player 2');
  });

  it('toggles ship orientation on repeated click and announces it with direction', async () => {
    const user = userEvent.setup({ delay: null });

    renderPlacementScreen();

    const shipRow = screen.getByRole('button', { name: /4-палубный/ });
    await user.click(shipRow);
    await user.click(shipRow);

    expect(screen.getByRole('status').textContent).toBe('Ориентация 4-палубного корабля: вертикально');

    await user.click(shipRow);

    expect(screen.getByRole('status').textContent).toBe('Ориентация 4-палубного корабля: горизонтально');
  });

  it('selects and places a ship on the field', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    await user.click(screen.getByText('4-палубный'));
    await user.click(screen.getByRole('button', { name: 'Клетка А1' }));

    expect(container.querySelectorAll('.cell[class*="ship-"]').length).toBe(4);
  });

  it('shows a valid preview after selecting a ship and follows hover', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    const shipRow = screen.getByRole('button', { name: /4-палубный/ });
    await user.click(shipRow);

    expect(shipRow.getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelectorAll('.cell--preview-valid')).toHaveLength(4);
    expect(screen.getByRole('button', { name: 'Клетка А1' }).className).toContain('cell--preview-valid');

    await user.hover(screen.getByRole('button', { name: 'Клетка Б3' }));

    expect(container.querySelectorAll('.cell--preview-valid')).toHaveLength(4);
    expect(screen.getByRole('button', { name: 'Клетка Б3' }).className).toContain('cell--preview-valid');
    expect(screen.getByRole('button', { name: 'Клетка А1' }).className).not.toContain('cell--preview-valid');
  });

  it('shows an invalid preview and rejects placement outside the field', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    await user.click(screen.getByRole('button', { name: /4-палубный/ }));
    await user.click(screen.getByRole('button', { name: 'Клетка И9' }));

    expect(container.querySelectorAll('.cell--preview-invalid')).toHaveLength(2);
    expect(container.querySelectorAll('.cell.ship')).toHaveLength(0);
    expect(screen.getByRole('status').textContent).toBe('Нельзя поставить корабль в клетку И9');

    await user.click(screen.getByRole('button', { name: 'Клетка А1' }));

    expect(container.querySelectorAll('.cell.ship')).toHaveLength(4);
    expect(screen.getByRole('status').textContent).toBe(
      'Корабль поставлен: А1–Г1. Стрелки — переместить, Tab — к кораблям.',
    );
  });

  it('rotates the selected ship on repeated click', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    const shipRow = screen.getByRole('button', { name: /4-палубный/ });
    await user.click(shipRow);
    await user.click(shipRow);

    expect(container.querySelectorAll('.cell--preview-valid')).toHaveLength(4);
    expect(screen.getByRole('button', { name: 'Клетка А2' }).className).toContain('cell--preview-valid');
    expect(screen.getByRole('button', { name: 'Клетка Б1' }).className).not.toContain('cell--preview-valid');

    await user.click(shipRow);

    expect(screen.getByRole('button', { name: 'Клетка Б1' }).className).toContain('cell--preview-valid');
  });

  it('clears selection after placement', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    const shipRow = screen.getByRole('button', { name: /3-палубный/ });
    await user.click(shipRow);
    await user.click(screen.getByRole('button', { name: 'Клетка А1' }));

    expect(shipRow.getAttribute('aria-pressed')).toBe('false');
    expect(container.querySelectorAll('.cell--preview-valid')).toHaveLength(0);
    expect(screen.getByRole('status').textContent).toBe(
      'Корабль поставлен: А1–В1. Стрелки — переместить, Tab — к кораблям.',
    );
  });

  it('keeps only one ship selected when choosing another one', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    const fourDeck = screen.getByRole('button', { name: /4-палубный/ });
    const threeDeck = screen.getByRole('button', { name: /3-палубный/ });

    await user.click(fourDeck);
    await user.click(threeDeck);

    expect(fourDeck.getAttribute('aria-pressed')).toBe('false');
    expect(threeDeck.getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelectorAll('.cell--preview-valid')).toHaveLength(3);
    expect(screen.getByRole('status').textContent).toBe('Выбран 3-палубный корабль');
  });

  it('rotates a placed ship by clicking it', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    await user.click(screen.getByRole('button', { name: /3-палубный/ }));
    await user.click(screen.getByRole('button', { name: 'Клетка Б2' }));

    expect(container.querySelectorAll('.cell.ship')).toHaveLength(3);

    await user.click(screen.getByRole('button', { name: 'Клетка В2' }));

    expect(container.querySelectorAll('.cell.ship')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Клетка В1' }).className).toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка В2' }).className).toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка В3' }).className).toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка Б2' }).className).not.toContain('ship');
    expect(screen.getByRole('status').textContent).toBe('Корабль повёрнут вертикально вокруг клетки В2');
  });

  it('moves focus to the preview cell after selecting a ship', async () => {
    const user = userEvent.setup({ delay: null });
    renderPlacementScreen();

    await user.click(screen.getByRole('button', { name: /4-палубный/ }));

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Клетка А1' }));
  });

  it('exposes the board as an application region with instructions', () => {
    renderPlacementScreen();

    const board = screen.getByRole('application', { name: 'Поле для расстановки кораблей' });
    expect(board).toBeTruthy();
    expect(board.getAttribute('aria-describedby')).toBe('placement-hint');
  });

  it('skip link moves focus to the first available ship in the tray', async () => {
    const user = userEvent.setup({ delay: null });
    renderPlacementScreen();

    const skipLink = screen.getByRole('link', { name: 'Перейти к расстановке кораблей' });
    skipLink.focus();
    await user.keyboard('{Enter}');

    expect(document.activeElement).toBe(screen.getByRole('button', { name: /4-палубный/ }));
  });

  it('supports keyboard placement with arrow preview movement', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    const shipRow = screen.getByRole('button', { name: /4-палубный/ });
    shipRow.focus();
    await user.keyboard('{Enter}');

    expect(shipRow.getAttribute('aria-pressed')).toBe('true');

    const firstCell = screen.getByRole('button', { name: 'Клетка А1' });
    expect(document.activeElement).toBe(firstCell);
    await user.keyboard('{ArrowDown}');

    const nextCell = screen.getByRole('button', { name: 'Клетка А2' });
    expect(document.activeElement).toBe(nextCell);
    expect(nextCell.className).toContain('cell--preview-valid');

    await user.keyboard('{Enter}');

    expect(container.querySelectorAll('.cell.ship')).toHaveLength(4);
  });

  it('keeps focus on the placed cell, shows skip link on Tab, then continues to next cell', async () => {
    const user = userEvent.setup({ delay: null });
    renderPlacementScreen();

    const shipRow = screen.getByRole('button', { name: /3-палубный/ });
    shipRow.focus();
    await user.keyboard('{Enter}');

    const cell = screen.getByRole('button', { name: 'Клетка А1' });
    expect(document.activeElement).toBe(cell);

    await user.keyboard('{Enter}');

    expect(document.activeElement).toBe(cell);
    expect(screen.getByRole('status').textContent).toContain('Tab — к кораблям');

    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Перейти к расстановке кораблей' }));

    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Клетка Б1' }));
  });

  it('shows skip link only once when tabbing across the same ship', async () => {
    const user = userEvent.setup({ delay: null });
    renderPlacementScreen();

    await user.click(screen.getByRole('button', { name: /4-палубный/ }));
    await user.click(screen.getByRole('button', { name: 'Клетка А1' }));

    const firstCell = screen.getByRole('button', { name: 'Клетка А1' });
    firstCell.focus();

    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Перейти к расстановке кораблей' }));

    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Клетка Б1' }));

    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Клетка В1' }));

    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Клетка Г1' }));
  });

  it('moves focus across empty board cells with arrow keys', async () => {
    const user = userEvent.setup({ delay: null });
    renderPlacementScreen();

    const cell = screen.getByRole('button', { name: 'Клетка А1' });
    cell.focus();
    await user.keyboard('{ArrowRight}');

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Клетка Б1' }));

    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Клетка Б2' }));
  });

  it('moves focus to next cell on Tab from an empty board cell', async () => {
    const user = userEvent.setup({ delay: null });
    renderPlacementScreen();

    const cell = screen.getByRole('button', { name: 'Клетка Д5' });
    cell.focus();
    await user.keyboard('{Tab}');

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Клетка Е5' }));
  });

  it('does not jump to board on Shift+Tab from tray when nothing was placed', async () => {
    const user = userEvent.setup({ delay: null });
    renderPlacementScreen();

    const shipRow = screen.getByRole('button', { name: /4-палубный/ });
    shipRow.focus();
    await user.tab({ shift: true });

    expect(document.activeElement).not.toBe(screen.getByRole('button', { name: 'Клетка А1' }));
  });

  it('moves a placed ship with arrow keys and commits with Enter', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    await user.click(screen.getByRole('button', { name: /3-палубный/ }));
    await user.click(screen.getByRole('button', { name: 'Клетка Б2' }));

    const grabCell = screen.getByRole('button', { name: 'Клетка В2' });
    grabCell.focus();
    await user.keyboard('{ArrowDown}');

    const targetCell = screen.getByRole('button', { name: 'Клетка В3' });
    expect(document.activeElement).toBe(targetCell);
    expect(container.querySelectorAll('.cell--preview-valid')).toHaveLength(3);
    expect(screen.getByRole('status').textContent).toContain('Корабль выбран для перемещения');

    await user.keyboard('{Enter}');

    expect(screen.getByRole('button', { name: 'Клетка Б3' }).className).toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка В3' }).className).toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка Г3' }).className).toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка В2' }).className).not.toContain('ship');
    expect(screen.getByRole('status').textContent).toBe('Корабль перемещён в клетку В3');
    expect(container.querySelectorAll('.cell--preview-valid')).toHaveLength(0);
  });

  it('rejects an invalid keyboard move and cancels with Escape restoring focus', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    await user.click(screen.getByRole('button', { name: /3-палубный/ }));
    await user.click(screen.getByRole('button', { name: 'Клетка Б2' }));
    await user.click(screen.getByRole('button', { name: /1-палубный/ }));
    await user.click(screen.getByRole('button', { name: 'Клетка Д4' }));

    const grabCell = screen.getByRole('button', { name: 'Клетка В2' });
    grabCell.focus();
    await user.keyboard('{ArrowDown}');

    expect(screen.getByRole('button', { name: 'Клетка В3' }).className).toContain('cell--preview-invalid');
    await user.keyboard('{Enter}');

    expect(screen.getByRole('status').textContent).toBe('Нельзя переместить корабль в клетку В3');
    expect(screen.getByRole('button', { name: 'Клетка В2' }).className).toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка Д4' }).className).toContain('ship');

    await user.keyboard('{Escape}');

    expect(document.activeElement).toBe(grabCell);
    expect(screen.getByRole('status').textContent).toBe('Перемещение корабля отменено');
    expect(container.querySelectorAll('.cell--preview-invalid')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Клетка Б2' }).className).toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка В2' }).className).toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка Г2' }).className).toContain('ship');
  });

  it('rotates a placed ship with Enter when it is not being moved', async () => {
    const user = userEvent.setup({ delay: null });
    renderPlacementScreen();

    await user.click(screen.getByRole('button', { name: /3-палубный/ }));
    await user.click(screen.getByRole('button', { name: 'Клетка Б2' }));

    const cell = screen.getByRole('button', { name: 'Клетка В2' });
    cell.focus();
    await user.keyboard('{Enter}');

    expect(screen.getByRole('status').textContent).toBe('Корабль повёрнут вертикально вокруг клетки В2');
  });

  it('cancels selection with Escape', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    const shipRow = screen.getByRole('button', { name: /4-палубный/ });
    await user.click(shipRow);
    expect(container.querySelectorAll('.cell--preview-valid')).toHaveLength(4);

    await user.keyboard('{Escape}');

    expect(shipRow.getAttribute('aria-pressed')).toBe('false');
    expect(container.querySelectorAll('.cell--preview-valid')).toHaveLength(0);
    expect(screen.getByRole('status').textContent).toBe('Выбор корабля отменён');
  });

  it('auto places and clears ships on the field', async () => {
    let seed = 20261216;
    const randomSpy = vi.spyOn(Math, 'random').mockImplementation(() => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    });

    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    const shipCells = () => container.querySelectorAll('.cell[class*="ship-"]');
    expect(shipCells().length).toBe(0);

    await user.click(screen.getByRole('button', { name: 'Авторасстановка' }));
    expect(shipCells().length).toBe(20);

    await user.click(screen.getByRole('button', { name: 'Очистить' }));
    expect(shipCells().length).toBe(0);

    randomSpy.mockRestore();
  });

  it('moves a placed ship with a mouse drag and suppresses the click after it', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    await user.click(screen.getByRole('button', { name: /3-палубный/ }));
    await user.click(screen.getByRole('button', { name: 'Клетка Б2' }));

    const startCell = screen.getByRole('button', { name: 'Клетка В2' });
    const targetCell = screen.getByRole('button', { name: 'Клетка Д2' });
    const root = container.querySelector('.placement-screen') as Element;
    stubElementFromPoint(targetCell);

    dispatchPointer(startCell, 'pointerdown', { clientX: 0, clientY: 0 });
    dispatchPointer(root, 'pointermove', { clientX: 20, clientY: 0 });

    expect(targetCell.className).toContain('cell--preview-valid');
    expect(root.className).toContain('placement-screen--dragging');

    dispatchPointer(root, 'pointerup', { clientX: 20, clientY: 0 });

    expect(screen.getByRole('button', { name: 'Клетка Б2' }).className).not.toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка В2' }).className).not.toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка Г2' }).className).toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка Д2' }).className).toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка Е2' }).className).toContain('ship');
    expect(container.querySelectorAll('.cell--preview-valid')).toHaveLength(0);
    expect(screen.getByRole('status').textContent).toBe('Корабль перемещён в клетку Д2');

    fireEvent.click(startCell);

    expect(screen.getByRole('status').textContent).toBe('Корабль перемещён в клетку Д2');
    expect(container.querySelectorAll('.cell.ship')).toHaveLength(3);
  });

  it('keeps the orientation of a dragged ship regardless of the movement direction', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    await user.click(screen.getByRole('button', { name: /3-палубный/ }));
    await user.click(screen.getByRole('button', { name: 'Клетка Б2' }));

    const startCell = screen.getByRole('button', { name: 'Клетка В2' });
    const targetCell = screen.getByRole('button', { name: 'Клетка Б4' });
    const root = container.querySelector('.placement-screen') as Element;
    stubElementFromPoint(targetCell);

    dispatchPointer(startCell, 'pointerdown', { clientX: 0, clientY: 0 });
    dispatchPointer(root, 'pointermove', { clientX: 0, clientY: 20 });
    dispatchPointer(root, 'pointerup', { clientX: 0, clientY: 20 });

    expect(screen.getByRole('button', { name: 'Клетка А4' }).className).toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка Б4' }).className).toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка В4' }).className).toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка Б3' }).className).not.toContain('ship');
    expect(screen.getByRole('status').textContent).toBe('Корабль перемещён в клетку Б4');
  });

  it('rejects an invalid drag and keeps the ship in place', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    await user.click(screen.getByRole('button', { name: /3-палубный/ }));
    await user.click(screen.getByRole('button', { name: 'Клетка Б2' }));

    const startCell = screen.getByRole('button', { name: 'Клетка В2' });
    const targetCell = screen.getByRole('button', { name: 'Клетка А1' });
    const root = container.querySelector('.placement-screen') as Element;
    stubElementFromPoint(targetCell);

    dispatchPointer(startCell, 'pointerdown', { clientX: 0, clientY: 0 });
    dispatchPointer(root, 'pointermove', { clientX: 20, clientY: 0 });

    expect(container.querySelectorAll('.cell--preview-invalid').length).toBeGreaterThan(0);

    dispatchPointer(root, 'pointerup', { clientX: 20, clientY: 0 });

    expect(screen.getByRole('button', { name: 'Клетка Б2' }).className).toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка В2' }).className).toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка Г2' }).className).toContain('ship');
    expect(container.querySelectorAll('.cell.ship')).toHaveLength(3);
    expect(screen.getByRole('status').textContent).toBe('Нельзя переместить корабль в клетку А1');
  });

  it('removes a placed ship with Delete and allows placing it again', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    await user.click(screen.getByRole('button', { name: /4-палубный/ }));
    await user.click(screen.getByRole('button', { name: 'Клетка А1' }));

    const placedCell = screen.getByRole('button', { name: 'Клетка А1' });
    placedCell.focus();
    await user.keyboard('{Delete}');

    expect(container.querySelectorAll('.cell[class*="ship-"]')).toHaveLength(0);
    expect(screen.getByRole('status').textContent).toBe('Корабль убран с поля');
    expect(screen.getByRole('button', { name: /4-палубный/ }).hasAttribute('disabled')).toBe(false);

    await user.click(screen.getByRole('button', { name: /4-палубный/ }));
    await user.click(screen.getByRole('button', { name: 'Клетка В2' }));

    expect(container.querySelectorAll('.cell[class*="ship-"]')).toHaveLength(4);
  });

  it('removes a placed ship with Backspace and ignores Delete on empty cell', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    await user.click(screen.getByRole('button', { name: /3-палубный/ }));
    await user.click(screen.getByRole('button', { name: 'Клетка Б2' }));

    const emptyCell = screen.getByRole('button', { name: 'Клетка И9' });
    emptyCell.focus();
    await user.keyboard('{Delete}');
    expect(container.querySelectorAll('.cell[class*="ship-"]')).toHaveLength(3);

    const shipCell = screen.getByRole('button', { name: 'Клетка Б2' });
    shipCell.focus();
    await user.keyboard('{Backspace}');
    expect(container.querySelectorAll('.cell[class*="ship-"]')).toHaveLength(0);
    expect(screen.getByRole('status').textContent).toBe('Корабль убран с поля');
  });

  it('moves focus to the first remaining ship in reading order after deletion', async () => {
    const user = userEvent.setup({ delay: null });
    renderPlacementScreen();

    await user.click(screen.getByRole('button', { name: /4-палубный/ }));
    await user.click(screen.getByRole('button', { name: 'Клетка Ж1' }));

    await user.click(screen.getByRole('button', { name: /3-палубный/ }));
    await user.click(screen.getByRole('button', { name: 'Клетка А1' }));

    const shipToDelete = screen.getByRole('button', { name: 'Клетка Ж1' });
    shipToDelete.focus();
    await user.keyboard('{Delete}');

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Клетка А1' }));
  });

  it('does not remove a ship with Delete while placing a new ship', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    await user.click(screen.getByRole('button', { name: /3-палубный/ }));
    await user.click(screen.getByRole('button', { name: 'Клетка Б2' }));

    await user.click(screen.getByRole('button', { name: /4-палубный/ }));
    const boardCell = screen.getByRole('button', { name: 'Клетка Б2' });
    boardCell.focus();
    await user.keyboard('{Delete}');

    expect(container.querySelectorAll('.cell[class*="ship-"]')).toHaveLength(3);
    expect(screen.getByRole('button', { name: /4-палубный/ }).getAttribute('aria-pressed')).toBe('true');
  });

  it('does not rotate existing ship when placing another ship on it', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    await user.click(screen.getByRole('button', { name: /3-палубный/ }));
    await user.click(screen.getByRole('button', { name: 'Клетка Б2' }));

    await user.click(screen.getByRole('button', { name: /4-палубный/ }));
    await user.click(screen.getByRole('button', { name: 'Клетка Б2' }));

    expect(screen.getByRole('status').textContent).toBe('Нельзя поставить корабль в клетку Б2');
    expect(screen.getByRole('button', { name: /4-палубный/ }).getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelectorAll('.cell[class*="ship-"]')).toHaveLength(3);
  });

  it('moves Tab from last empty board cell to tray', async () => {
    const user = userEvent.setup({ delay: null });
    renderPlacementScreen();

    const cell = screen.getByRole('button', { name: 'Клетка К10' });
    cell.focus();
    await user.keyboard('{Tab}');

    expect(document.activeElement).toBe(screen.getByRole('button', { name: /4-палубный/ }));
  });

  it('wraps Tab from end of row to next row on empty board', async () => {
    const user = userEvent.setup({ delay: null });
    renderPlacementScreen();

    const cell = screen.getByRole('button', { name: 'Клетка К1' });
    cell.focus();
    await user.keyboard('{Tab}');

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Клетка А2' }));
  });

  it('focuses tray container via skip link when all ships are placed', async () => {
    const user = userEvent.setup({ delay: null });
    renderPlacementScreen();

    await user.click(screen.getByRole('button', { name: 'Авторасстановка' }));

    const skipLink = screen.getByRole('link', { name: 'Перейти к расстановке кораблей' });
    skipLink.focus();
    await user.keyboard('{Enter}');

    expect(document.activeElement?.id).toBe('placement-tray');
  });

  it('ignores board keydown when target is not a cell', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();
    const board = container.querySelector('.placement-screen__board') as HTMLElement;

    board.focus();
    await user.keyboard('{Delete}');
    await user.keyboard('{Enter}');
    await user.keyboard('{ArrowRight}');

    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('removes a placed ship when dragged outside the field', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    await user.click(screen.getByRole('button', { name: /3-палубный/ }));
    await user.click(screen.getByRole('button', { name: 'Клетка Б2' }));

    const startCell = screen.getByRole('button', { name: 'Клетка В2' });
    const tray = container.querySelector('.placement-screen__tray') as Element;
    const root = container.querySelector('.placement-screen') as Element;
    stubElementFromPoint(tray);

    dispatchPointer(startCell, 'pointerdown', { clientX: 0, clientY: 0 });
    dispatchPointer(root, 'pointermove', { clientX: 20, clientY: 0 });
    dispatchPointer(root, 'pointerup', { clientX: 20, clientY: 0 });

    expect(container.querySelectorAll('.cell.ship')).toHaveLength(0);
    expect(screen.getByRole('status').textContent).toBe('Корабль убран с поля');
    expect(screen.getByRole('button', { name: /3-палубный/ }).getAttribute('aria-pressed')).toBe('false');
  });

  it('places a ship by dragging it from the dock and cancels the trailing click', async () => {
    const { container } = renderPlacementScreen();

    const threeDeck = screen.getByRole('button', { name: /3-палубный/ });
    const targetCell = screen.getByRole('button', { name: 'Клетка В3' });
    const root = container.querySelector('.placement-screen') as Element;
    stubElementFromPoint(targetCell);

    dispatchPointer(threeDeck, 'pointerdown', { clientX: 0, clientY: 0 });
    dispatchPointer(root, 'pointermove', { clientX: 20, clientY: 0 });

    expect(container.querySelectorAll('.cell--preview-valid')).toHaveLength(3);

    dispatchPointer(root, 'pointerup', { clientX: 20, clientY: 0 });
    fireEvent.click(threeDeck);

    expect(screen.getByRole('button', { name: 'Клетка В3' }).className).toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка Г3' }).className).toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка Д3' }).className).toContain('ship');
    expect(threeDeck.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByRole('status').textContent).toBe(
      'Корабль поставлен: В3–Д3. Стрелки — переместить, Tab — к кораблям.',
    );
  });

  it('keeps normal click behavior below the drag threshold', async () => {
    const user = userEvent.setup({ delay: null });
    renderPlacementScreen();

    const threeDeck = screen.getByRole('button', { name: /3-палубный/ });
    const startCell = screen.getByRole('button', { name: 'Клетка Б2' });
    const root = document.querySelector('.placement-screen') as Element;

    dispatchPointer(threeDeck, 'pointerdown', { clientX: 0, clientY: 0 });
    dispatchPointer(root, 'pointermove', { clientX: 2, clientY: 0 });
    dispatchPointer(root, 'pointerup', { clientX: 2, clientY: 0 });

    await user.click(threeDeck);
    await user.click(startCell);

    const shipCell = screen.getByRole('button', { name: 'Клетка В2' });
    dispatchPointer(shipCell, 'pointerdown', { clientX: 0, clientY: 0 });
    dispatchPointer(root, 'pointermove', { clientX: 2, clientY: 0 });
    dispatchPointer(root, 'pointerup', { clientX: 2, clientY: 0 });
    await user.click(shipCell);

    expect(screen.getByRole('status').textContent).toBe('Корабль повёрнут вертикально вокруг клетки В2');
  });

  it('cancels a drag with Escape and with pointercancel', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    await user.click(screen.getByRole('button', { name: /3-палубный/ }));
    await user.click(screen.getByRole('button', { name: 'Клетка Б2' }));

    const startCell = screen.getByRole('button', { name: 'Клетка В2' });
    const targetCell = screen.getByRole('button', { name: 'Клетка Д2' });
    const root = container.querySelector('.placement-screen') as Element;
    stubElementFromPoint(targetCell);

    dispatchPointer(startCell, 'pointerdown', { clientX: 0, clientY: 0 });
    dispatchPointer(root, 'pointermove', { clientX: 20, clientY: 0 });
    fireEvent.keyDown(root, { key: 'Escape' });
    dispatchPointer(root, 'pointerup', { clientX: 20, clientY: 0 });

    expect(screen.getByRole('status').textContent).toBe('Перемещение корабля отменено');
    expect(screen.getByRole('button', { name: 'Клетка Б2' }).className).toContain('ship');
    expect(container.querySelectorAll('.cell--preview-valid')).toHaveLength(0);

    dispatchPointer(startCell, 'pointerdown', { clientX: 0, clientY: 0 });
    dispatchPointer(root, 'pointermove', { clientX: 20, clientY: 0 });
    dispatchPointer(root, 'pointercancel', { clientX: 20, clientY: 0 });

    expect(screen.getByRole('button', { name: 'Клетка Б2' }).className).toContain('ship');
    expect(container.querySelectorAll('.cell--preview-valid')).toHaveLength(0);
  });

  it('supports touch pointer drags and cancels on lost pointer capture', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    await user.click(screen.getByRole('button', { name: /3-палубный/ }));
    await user.click(screen.getByRole('button', { name: 'Клетка Б2' }));

    const startCell = screen.getByRole('button', { name: 'Клетка В2' });
    const targetCell = screen.getByRole('button', { name: 'Клетка Д2' });
    const root = container.querySelector('.placement-screen') as Element;
    stubElementFromPoint(targetCell);

    dispatchPointer(startCell, 'pointerdown', { pointerType: 'touch', clientX: 0, clientY: 0 });
    dispatchPointer(root, 'pointermove', { pointerType: 'touch', clientX: 20, clientY: 0 });
    dispatchPointer(root, 'pointerup', { pointerType: 'touch', clientX: 20, clientY: 0 });

    expect(screen.getByRole('button', { name: 'Клетка Г2' }).className).toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка Д2' }).className).toContain('ship');
    expect(screen.getByRole('button', { name: 'Клетка Е2' }).className).toContain('ship');

    const movedStartCell = screen.getByRole('button', { name: 'Клетка Д2' });
    dispatchPointer(movedStartCell, 'pointerdown', { clientX: 0, clientY: 0 });
    dispatchPointer(root, 'pointermove', { clientX: 20, clientY: 0 });
    dispatchPointer(root, 'lostpointercapture', { clientX: 20, clientY: 0 });

    expect(screen.getByRole('button', { name: 'Клетка Г2' }).className).toContain('ship');
    expect(container.querySelectorAll('.cell--preview-valid')).toHaveLength(0);
  });

  it('drags the selected ship preview from the board to a new cell', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderPlacementScreen();

    await user.click(screen.getByRole('button', { name: /3-палубный/ }));

    const previewOrigin = screen.getByRole('button', { name: 'Клетка Б2' });
    fireEvent.mouseEnter(previewOrigin);

    const previewCell = screen.getByRole('button', { name: 'Клетка В2' });
    const targetCell = screen.getByRole('button', { name: 'Клетка Д4' });
    const root = container.querySelector('.placement-screen') as Element;
    stubElementFromPoint(targetCell);

    dispatchPointer(previewCell, 'pointerdown', { clientX: 0, clientY: 0 });
    dispatchPointer(root, 'pointermove', { clientX: 20, clientY: 20 });
    dispatchPointer(root, 'pointerup', { clientX: 20, clientY: 20 });

    expect(screen.getByRole('button', { name: 'Клетка Д4' }).className).toContain('ship');
    expect(screen.getByRole('status').textContent).toContain('Корабль поставлен');
  });

  it('re-renders the visible placement status in the new locale after switching language', async () => {
    const user = userEvent.setup({ delay: null });
    render(
      <>
        <LocaleSwitchButton locale="en" />
        <PlacementScreen players={['Player 1']} onPlayersChange={vi.fn()} onReady={vi.fn()} />
      </>,
    );

    const shipRow = screen.getByRole('button', { name: /4-палубный/ });
    await user.click(shipRow);
    await user.click(shipRow);
    expect(screen.getByRole('status').textContent).toBe('Ориентация 4-палубного корабля: вертикально');

    await user.click(screen.getByRole('button', { name: 'switch-en' }));

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe('4-deck ship orientation: vertically');
    });
    expect(screen.getByRole('heading', { name: 'Ship placement' })).toBeTruthy();
  });
});
