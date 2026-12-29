import { CountdownTimer } from '@/shared/ui';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { HandoffScreen } from './HandoffScreen';

const noop = vi.fn();

describe('HandoffScreen', () => {
  it('renders title, description and confirm action', async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();

    render(
      <HandoffScreen
        title="Передайте устройство"
        description={
          <>
            <strong>Игрок 1</strong> расставил корабли.
          </>
        }
        confirmLabel="Я готов"
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Передайте устройство' })).toBeTruthy();
    expect(screen.getByText(/расставил корабли/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Я готов' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('renders progress items with done and pending states', () => {
    render(
      <HandoffScreen
        title="Передайте устройство"
        description="Следующий игрок"
        progressItems={[
          { label: 'Игрок 1 — готов', done: true },
          { label: 'Игрок 2 — ждёт', done: false },
        ]}
        confirmLabel="Продолжить"
        onConfirm={noop}
      />,
    );

    expect(screen.getByLabelText('Прогресс подготовки')).toBeTruthy();
    expect(screen.getByText('Игрок 1 — готов')).toBeTruthy();
    expect(screen.getByText('Игрок 2 — ждёт')).toBeTruthy();

    const done = screen.getByText('Игрок 1 — готов').closest('.handoff__progress-item');
    const pending = screen.getByText('Игрок 2 — ждёт').closest('.handoff__progress-item');
    expect(done?.className).toContain('handoff__progress-item--done');
    expect(pending?.className).not.toContain('handoff__progress-item--done');
  });

  it('disables confirm button when requested', () => {
    render(
      <HandoffScreen
        title="Передайте устройство"
        description="..."
        confirmLabel="Готово"
        onConfirm={noop}
        confirmDisabled
      />,
    );

    expect((screen.getByRole('button', { name: 'Готово' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('focuses confirm button and supports keyboard activation', async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();

    render(
      <HandoffScreen title="Передайте устройство" description="..." confirmLabel="Готово" onConfirm={onConfirm} />,
    );

    const button = screen.getByRole('button', { name: 'Готово' });
    expect(document.activeElement).toBe(button);

    await user.keyboard('{Enter}');
    await user.keyboard('[Space]');

    expect(onConfirm).toHaveBeenCalledTimes(2);
  });

  it('renders waiting timer and secondary action without confirmation', async () => {
    const onLeave = vi.fn();
    const user = userEvent.setup();

    render(
      <HandoffScreen
        title="Флот готов"
        description="Ожидаем, пока соперник расставит корабли"
        progressItems={[
          { label: 'Вы — флот готов', done: true },
          { label: 'Соперник — расставляет корабли', done: false },
        ]}
        timer={<CountdownTimer label="Осталось времени на расстановку" remainingSeconds={120} />}
        secondaryAction={
          <button type="button" onClick={onLeave}>
            Покинуть комнату
          </button>
        }
      />,
    );

    expect(screen.getByRole('timer', { name: 'Осталось времени на расстановку' }).textContent).toBe('02:00');
    expect(screen.queryByRole('button', { name: /Готово|Я .*начать/ })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Покинуть комнату' }));
    expect(onLeave).toHaveBeenCalledTimes(1);
  });
});
