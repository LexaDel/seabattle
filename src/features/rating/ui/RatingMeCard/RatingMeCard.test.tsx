import { I18nTestProvider } from '@/test/authTestUtils';
import { makeRatingMe } from '@/test/fixtures';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { RatingMeCard } from './RatingMeCard';

function renderCard(props: Partial<Parameters<typeof RatingMeCard>[0]> = {}) {
  const onGoToMyPage = props.onGoToMyPage ?? vi.fn();
  const onPlayOnline = props.onPlayOnline ?? vi.fn();

  render(
    <I18nTestProvider>
      <RatingMeCard
        me={props.me ?? makeRatingMe()}
        displayName={props.displayName}
        isOnCurrentPage={props.isOnCurrentPage ?? true}
        onGoToMyPage={onGoToMyPage}
        onPlayOnline={onPlayOnline}
      />
    </I18nTestProvider>,
  );

  return { onGoToMyPage, onPlayOnline };
}

describe('RatingMeCard', () => {
  it('renders ranked stats with display name and on-page hint', () => {
    renderCard({ displayName: 'Alice', isOnCurrentPage: true });

    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.getByText('Матчи')).toBeTruthy();
    expect(screen.getByText('Победы')).toBeTruthy();
    expect(screen.getByText('Винрейт')).toBeTruthy();
    expect(screen.getByText('128')).toBeTruthy();
    expect(screen.getByText('74')).toBeTruthy();
    expect(screen.getByText('Вы показаны на текущей странице рейтинга')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'К моей позиции' })).toBeNull();
    expect(screen.queryByText('Вы ещё не в рейтинге')).toBeNull();
  });

  it('renders off-page hint and jump action when ranked user is not on current page', async () => {
    const user = userEvent.setup();
    const { onGoToMyPage } = renderCard({
      me: makeRatingMe({ rank: 240, rating: 1105, wins: 0, matchesPlayed: 0 }),
      isOnCurrentPage: false,
    });

    expect(screen.getByText('Ваше место (240) на другой странице таблицы')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'К моей позиции' }));
    expect(onGoToMyPage).toHaveBeenCalledTimes(1);
  });

  it('shows unranked state when ranked=false even if legacy wins/losses are non-zero', () => {
    renderCard({
      me: makeRatingMe({ ranked: false, rank: null, rating: null, wins: 12, losses: 10, matchesPlayed: 22 }),
    });

    expect(screen.getByText('Вы ещё не в рейтинге')).toBeTruthy();
    expect(screen.queryByText('22')).toBeNull();
  });

  it('falls back to unranked state if ranked=true but rank or rating is missing', () => {
    const { unmount } = render(
      <I18nTestProvider>
        <RatingMeCard
          me={makeRatingMe({ ranked: true, rank: null, rating: 1000 })}
          isOnCurrentPage={false}
          onGoToMyPage={vi.fn()}
          onPlayOnline={vi.fn()}
        />
      </I18nTestProvider>,
    );
    expect(screen.getByText('Вы ещё не в рейтинге')).toBeTruthy();
    unmount();

    renderCard({ me: makeRatingMe({ ranked: true, rank: 5, rating: null }) });
    expect(screen.getByText('Вы ещё не в рейтинге')).toBeTruthy();
  });
});
