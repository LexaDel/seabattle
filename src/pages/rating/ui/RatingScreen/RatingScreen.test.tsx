import type { FC } from 'react';

import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { RatingScreen } from './RatingScreen';

const ratingContentProps = vi.hoisted(() => ({
  onPlayOnline: undefined as (() => void) | undefined,
}));

vi.mock('@/features/rating', () => ({
  RatingContent: ((props: { onPlayOnline: () => void }) => {
    ratingContentProps.onPlayOnline = props.onPlayOnline;
    return <div data-testid="rating-feature-content" />;
  }) satisfies FC<{ onPlayOnline: () => void }>,
}));

describe('RatingScreen', () => {
  it('renders page header and rating feature content and passes callback through', () => {
    const onPlayOnline = vi.fn();
    render(
      <I18nTestProvider>
        <RatingScreen onPlayOnline={onPlayOnline} />
      </I18nTestProvider>,
    );

    expect(screen.getByRole('heading', { name: 'Рейтинг игроков' })).toBeTruthy();
    expect(screen.getByText('Рейтинг Elo за всё время')).toBeTruthy();
    expect(screen.getByTestId('rating-feature-content')).toBeTruthy();

    ratingContentProps.onPlayOnline?.();
    expect(onPlayOnline).toHaveBeenCalledTimes(1);
  });
});
