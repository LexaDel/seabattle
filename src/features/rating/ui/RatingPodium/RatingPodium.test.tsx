import { I18nTestProvider } from '@/test/authTestUtils';
import { DEFAULT_RATING_ITEMS } from '@/test/fixtures';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { RatingPodium } from './RatingPodium';

describe('RatingPodium', () => {
  it('renders accessible places, medals, localized ratings and captions', () => {
    render(
      <I18nTestProvider>
        <RatingPodium items={DEFAULT_RATING_ITEMS.slice(0, 3)} currentUserId="user-1" />
      </I18nTestProvider>,
    );

    const list = screen.getByRole('list', { name: 'Три лучших игрока' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(within(items[0]).getByText('Место 1')).toBeTruthy();
    expect(within(items[0]).getByText(/3\s?120/)).toBeTruthy();
    expect(within(items[0]).getByText(/152 игры/)).toBeTruthy();
    expect(within(items[0]).getByText(/104 победы/)).toBeTruthy();
    expect(within(items[0]).getByText(/68\s?% винрейт/)).toBeTruthy();
    expect(within(items[1]).getByText(/87 побед/)).toBeTruthy();
    expect(within(list).queryByText('Вы')).toBeNull();
  });

  it('marks current user on podium and renders without currentUserId', () => {
    const { unmount } = render(
      <I18nTestProvider>
        <RatingPodium items={[DEFAULT_RATING_ITEMS[7]]} currentUserId="user-1" />
      </I18nTestProvider>,
    );
    expect(screen.getByText('Вы')).toBeTruthy();
    unmount();

    render(
      <I18nTestProvider>
        <RatingPodium items={[]} />
      </I18nTestProvider>,
    );
    expect(screen.getByRole('list', { name: 'Три лучших игрока' })).toBeTruthy();
  });
});
