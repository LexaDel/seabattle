import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { HistoryPagination } from './HistoryPagination';

function renderPagination(page: number, totalPages: number, onPageChange = vi.fn()) {
  render(
    <I18nTestProvider>
      <HistoryPagination page={page} totalPages={totalPages} onPageChange={onPageChange} />
    </I18nTestProvider>,
  );

  return onPageChange;
}

describe('HistoryPagination', () => {
  it('renders nothing when there is at most one page', () => {
    const { container, rerender } = render(
      <I18nTestProvider>
        <HistoryPagination page={1} totalPages={1} onPageChange={vi.fn()} />
      </I18nTestProvider>,
    );

    expect(container.innerHTML).toBe('');
    rerender(
      <I18nTestProvider>
        <HistoryPagination page={1} totalPages={0} onPageChange={vi.fn()} />
      </I18nTestProvider>,
    );
    expect(container.innerHTML).toBe('');
  });

  it('navigates by numeric page callbacks without data-page attributes', async () => {
    const user = userEvent.setup({ delay: null });
    const onPageChange = renderPagination(7, 13);

    const nav = screen.getByRole('navigation', { name: 'Страницы истории матчей' });
    expect(within(nav).getByRole('button', { name: 'Страница 7' }).getAttribute('aria-current')).toBe('page');
    expect(nav.querySelectorAll('.history__ellipsis')).toHaveLength(2);
    expect(nav.querySelector('[data-page]')).toBeNull();

    await user.click(within(nav).getByRole('button', { name: 'Страница 8' }));
    expect(onPageChange).toHaveBeenCalledWith(8);

    await user.click(within(nav).getByRole('button', { name: 'Следующая страница' }));
    expect(onPageChange).toHaveBeenCalledWith(8);

    await user.click(within(nav).getByRole('button', { name: 'Предыдущая страница' }));
    expect(onPageChange).toHaveBeenCalledWith(6);
  });

  it('disables edge buttons on the first and last pages', () => {
    const { rerender } = render(
      <I18nTestProvider>
        <HistoryPagination page={1} totalPages={3} onPageChange={vi.fn()} />
      </I18nTestProvider>,
    );

    expect(screen.getByRole('button', { name: 'Предыдущая страница' })).toHaveProperty('disabled', true);
    expect(screen.getByRole('button', { name: 'Следующая страница' })).toHaveProperty('disabled', false);

    rerender(
      <I18nTestProvider>
        <HistoryPagination page={3} totalPages={3} onPageChange={vi.fn()} />
      </I18nTestProvider>,
    );
    expect(screen.getByRole('button', { name: 'Предыдущая страница' })).toHaveProperty('disabled', false);
    expect(screen.getByRole('button', { name: 'Следующая страница' })).toHaveProperty('disabled', true);
  });
});
