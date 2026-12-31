import { I18nTestProvider } from '@/test/authTestUtils';
import { DEFAULT_RATING_ITEMS } from '@/test/fixtures';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { RatingLeaderboard } from './RatingLeaderboard';

describe('RatingLeaderboard', () => {
  it('renders rows with rank tones, current user highlight and accessible stat labels', () => {
    render(
      <I18nTestProvider>
        <RatingLeaderboard rows={DEFAULT_RATING_ITEMS.slice(0, 4)} currentUserId="user-1" />
      </I18nTestProvider>,
    );

    const list = screen.getByRole('list', { name: 'Таблица рейтинга' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(4);
    expect(items[0].className).not.toContain('ui-leaderboard-row--me');
    expect(items[0].querySelector('.ui-leaderboard-row__rank--1')).not.toBeNull();
    expect(within(items[0]).getByText('152')).toBeTruthy();
    expect(within(items[0]).getByText('104')).toBeTruthy();
    expect(within(items[0]).getByText(/68\s?%/)).toBeTruthy();
  });

  it('marks current user row with aria-current and tag and renders dash for zero matches', () => {
    render(
      <I18nTestProvider>
        <RatingLeaderboard rows={[DEFAULT_RATING_ITEMS[7]]} currentUserId={DEFAULT_RATING_ITEMS[7].userId} />
      </I18nTestProvider>,
    );

    const row = screen.getByRole('listitem');
    expect(row.getAttribute('aria-current')).toBe('true');
    expect(within(row).getByText('Вы')).toBeTruthy();

    const { unmount } = render(
      <I18nTestProvider>
        <RatingLeaderboard
          rows={[
            { rank: 1, userId: 'u-zero', displayName: 'Zero', rating: 1000, wins: 0, losses: 0, matchesPlayed: 0 },
          ]}
          currentUserId="user-1"
        />
      </I18nTestProvider>,
    );
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
    unmount();
  });

  it('renders pinned pagination footer and focusable scroll region via Table', () => {
    render(
      <I18nTestProvider>
        <RatingLeaderboard rows={DEFAULT_RATING_ITEMS} footer={<button type="button">Go to page 2</button>} />
      </I18nTestProvider>,
    );

    const viewport = screen.getByRole('region', { name: 'Таблица рейтинга' });
    expect(viewport.getAttribute('tabindex')).toBe('0');
    const footerBtn = screen.getByRole('button', { name: 'Go to page 2' });
    expect(footerBtn.parentElement?.classList.contains('ui-table__footer')).toBe(true);
    expect(within(viewport).queryByRole('button', { name: 'Go to page 2' })).toBeNull();
  });

  it('centers current user row inside Table scroll viewport when jump token changes', () => {
    const rows = DEFAULT_RATING_ITEMS.slice(0, 9);
    const { rerender } = render(
      <I18nTestProvider>
        <RatingLeaderboard rows={rows} currentUserId="user-1" scrollToMeToken={0} />
      </I18nTestProvider>,
    );

    const scroller = screen.getByRole('region', { name: 'Таблица рейтинга' }) as HTMLDivElement;
    const meRow = scroller.querySelector<HTMLElement>('.ui-leaderboard-row--me') as HTMLElement;
    expect(meRow).not.toBeNull();

    scroller.scrollTop = 40;
    scroller.getBoundingClientRect = () => new DOMRect(0, 100, 800, 300);
    Object.defineProperty(scroller, 'clientHeight', { value: 300, configurable: true });
    meRow.getBoundingClientRect = () => new DOMRect(0, 900, 800, 60);
    Object.defineProperty(meRow, 'clientHeight', { value: 60, configurable: true });

    rerender(
      <I18nTestProvider>
        <RatingLeaderboard rows={rows} currentUserId="user-1" scrollToMeToken={1} />
      </I18nTestProvider>,
    );
    // offsetTop = 900 - 100 + 40 - 0(header) = 840; centered target = 840 - 150 + 30 = 720
    expect(scroller.scrollTop).toBe(720);
  });

  it('does not throw when jump token has no current user row in the list', () => {
    render(
      <I18nTestProvider>
        <RatingLeaderboard rows={DEFAULT_RATING_ITEMS.slice(0, 3)} currentUserId="user-1" scrollToMeToken={1} />
      </I18nTestProvider>,
    );

    const scroller = screen.getByRole('region', { name: 'Таблица рейтинга' }) as HTMLDivElement;
    expect(scroller.scrollTop).toBe(0);
  });
});
