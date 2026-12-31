import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { LeaderboardRow } from './LeaderboardRow';

describe('LeaderboardRow', () => {
  it('renders player stats', () => {
    render(
      <LeaderboardRow
        rank={1}
        rankTone="1"
        player={<span>A</span>}
        name="Адмирал_X"
        matches={153}
        wins={104}
        winRate="68%"
        rating={3120}
        streak="W5"
      />,
    );

    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('Адмирал_X')).toBeTruthy();
    expect(screen.getByText('153')).toBeTruthy();
    expect(screen.getByText('104')).toBeTruthy();
    expect(screen.getByText('68%')).toBeTruthy();
    expect(screen.getByText('3120')).toBeTruthy();
    expect(screen.getByText('W5')).toBeTruthy();
  });

  it('marks current player row', () => {
    const { container } = render(<LeaderboardRow rank={10} player={<span>Я</span>} name="Вы" rating={2150} isMe />);
    expect(container.firstElementChild?.className).toContain('ui-leaderboard-row--me');
  });

  it('omits optional cells and streak column class when values are not provided', () => {
    const { container } = render(<LeaderboardRow rank={101} player={<span>B</span>} name="Player" rating={980} />);

    expect(container.firstElementChild?.className).not.toContain('ui-leaderboard-row--with-streak');
    expect(container.querySelector('.ui-leaderboard-row__stat--win')).toBeNull();
    expect(container.querySelector('.ui-leaderboard-row__status')).toBeNull();
    expect(container.querySelectorAll('.ui-leaderboard-row__stat')).toHaveLength(1);
  });

  it('adds streak column class and renders streak when provided', () => {
    const { container } = render(
      <LeaderboardRow rank={4} player={<span>C</span>} name="Player" rating={2400} streak="—" />,
    );

    expect(container.firstElementChild?.className).toContain('ui-leaderboard-row--with-streak');
    expect(screen.getByText('—')).toBeTruthy();
  });
});
