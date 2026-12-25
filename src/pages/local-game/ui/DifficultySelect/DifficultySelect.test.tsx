import type { ReactNode } from 'react';

import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { DifficultySelect } from './DifficultySelect';
import * as optionsHook from './useDifficultyOptions';

const renderSelect = (ui: ReactNode) => render(<I18nTestProvider>{ui}</I18nTestProvider>);

describe('DifficultySelect', () => {
  it('renders all difficulty options', () => {
    renderSelect(<DifficultySelect onSelect={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Против компьютера' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Легко/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Средне/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Сложно/ })).toBeTruthy();
  });

  it('calls onSelect with selected difficulty', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    renderSelect(<DifficultySelect onSelect={onSelect} />);

    await user.click(screen.getByRole('button', { name: /Средне/ }));

    expect(onSelect).toHaveBeenCalledWith('medium');
  });

  it('shows in-development text for unavailable difficulty', () => {
    const spy = vi.spyOn(optionsHook, 'useDifficultyOptions').mockReturnValue([
      {
        difficulty: 'easy',
        title: 'Легко',
        description: 'Лёгкий режим',
        badge: 'Новичок',
        icon: <span aria-hidden="true">◎</span>,
        isImplemented: false,
      },
    ] as never);

    renderSelect(<DifficultySelect onSelect={vi.fn()} />);

    expect(screen.getByRole('button', { name: /В разработке/ })).toBeTruthy();
    spy.mockRestore();
  });
});
