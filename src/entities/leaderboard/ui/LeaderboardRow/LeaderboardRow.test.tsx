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
        winRate="68%"
        rating={3120}
        streak="W5"
      />,
    );

    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('Адмирал_X')).toBeTruthy();
    expect(screen.getByText('153')).toBeTruthy();
    expect(screen.getByText('68%')).toBeTruthy();
    expect(screen.getByText('3120')).toBeTruthy();
  });

  it('marks current player row', () => {
    const { container } = render(<LeaderboardRow rank={10} player={<span>Я</span>} name="Вы" rating={2150} isMe />);
    expect(container.firstElementChild?.className).toContain('ui-leaderboard-row--me');
  });
});
