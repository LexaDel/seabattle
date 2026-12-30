import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { RatingPagination } from './RatingPagination';

function renderPagination(page: number, totalPages: number, onPageChange = vi.fn()) {
  render(
    <I18nTestProvider>
      <RatingPagination page={page} totalPages={totalPages} onPageChange={onPageChange} />
    </I18nTestProvider>,
  );

  return onPageChange;
}

describe('RatingPagination', () => {
  it('returns null when there is at most one page', () => {
    const { container } = render(
      <I18nTestProvider>
        <RatingPagination page={1} totalPages={1} onPageChange={vi.fn()} />
      </I18nTestProvider>,
    );
    expect(container.innerHTML).toBe('');

    const { container: zeroContainer } = render(
      <I18nTestProvider>
        <RatingPagination page={1} totalPages={0} onPageChange={vi.fn()} />
      </I18nTestProvider>,
    );
    expect(zeroContainer.innerHTML).toBe('');
  });

  it('disables prev on first page and next on last page and ignores clicks on disabled buttons', async () => {
    const user = userEvent.setup();
    const onPageChange = renderPagination(1, 3);

    const nav = screen.getByRole('navigation', { name: 'Страницы рейтинга' });
    const prev = within(nav).getByRole('button', { name: 'Предыдущая страница' });
    const next = within(nav).getByRole('button', { name: 'Следующая страница' });

    expect(prev.hasAttribute('disabled')).toBe(true);
    expect(next.hasAttribute('disabled')).toBe(false);

    await user.click(prev);
    expect(onPageChange).not.toHaveBeenCalled();

    await user.click(next);
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it('calls onPageChange for numbered pages and navigates prev/next within range', async () => {
    const user = userEvent.setup();
    const onPageChange = renderPagination(2, 3);

    const nav = screen.getByRole('navigation', { name: 'Страницы рейтинга' });
    const page3 = within(nav).getByRole('button', { name: 'Страница 3' });
    expect(page3.getAttribute('aria-current')).toBeNull();

    await user.click(page3);
    expect(onPageChange).toHaveBeenCalledWith(3);

    await user.click(within(nav).getByRole('button', { name: 'Страница 2' }));
    expect(onPageChange).toHaveBeenCalledWith(2);

    await user.click(within(nav).getByRole('button', { name: 'Предыдущая страница' }));
    expect(onPageChange).toHaveBeenCalledWith(1);

    const lastPage = renderPagination(3, 3);
    await user.click(
      within(screen.getAllByRole('navigation', { name: 'Страницы рейтинга' }).at(-1) as HTMLElement).getByRole(
        'button',
        { name: 'Следующая страница' },
      ),
    );
    expect(lastPage).not.toHaveBeenCalled();
  });

  it('renders ellipsis separator for long page ranges', () => {
    renderPagination(10, 20);

    const nav = screen.getByRole('navigation', { name: 'Страницы рейтинга' });
    expect(nav.querySelectorAll('.rating-pagination__ellipsis').length).toBeGreaterThan(0);
  });
});
