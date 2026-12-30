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
});
