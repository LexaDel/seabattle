import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ProfileFriendsContent } from './ProfileFriendsContent';

vi.mock('@/features/friends', () => ({
  PresenceVisibilityPanel: ({ userId }: { userId: string }) => <div data-testid="presence-panel">{userId}</div>,
}));

describe('ProfileFriendsContent', () => {
  it('renders presence visibility panel for the given user', () => {
    const { rerender } = render(<ProfileFriendsContent userId="user-1" />);

    expect(screen.getByTestId('presence-panel').textContent).toBe('user-1');

    rerender(<ProfileFriendsContent userId="user-2" />);
    expect(screen.getByTestId('presence-panel').textContent).toBe('user-2');
  });
});
