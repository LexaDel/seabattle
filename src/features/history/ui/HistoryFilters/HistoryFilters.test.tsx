import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { HistoryFilters } from './HistoryFilters';

describe('HistoryFilters', () => {
  it('renders pressed state for active filter and reports typed filter values without dataset', async () => {
    const user = userEvent.setup({ delay: null });
    const onResultFilterChange = vi.fn();
    const onSearchChange = vi.fn();

    render(
      <I18nTestProvider>
        <HistoryFilters
          resultFilter="win"
          searchValue="волк"
          onResultFilterChange={onResultFilterChange}
          onSearchChange={onSearchChange}
        />
      </I18nTestProvider>,
    );

    const all = screen.getByRole('button', { name: 'Все' });
    const win = screen.getByRole('button', { name: 'Победы' });
    const loss = screen.getByRole('button', { name: 'Поражения' });
    expect(all.getAttribute('aria-pressed')).toBe('false');
    expect(win.getAttribute('aria-pressed')).toBe('true');
    expect(loss.getAttribute('aria-pressed')).toBe('false');
    expect(win.hasAttribute('data-filter')).toBe(false);

    await user.click(all);
    expect(onResultFilterChange).toHaveBeenCalledWith('all');

    await user.click(loss);
    expect(onResultFilterChange).toHaveBeenCalledWith('loss');

    const search = screen.getByLabelText('Поиск по сопернику');
    expect(search).toHaveProperty('value', 'волк');
    await user.type(search, '!');
    expect(onSearchChange).toHaveBeenCalled();
    expect(typeof onSearchChange.mock.calls.at(-1)?.[0]).toBe('string');
  });
});
