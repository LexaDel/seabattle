import { renderWithI18n } from '@/test/authTestUtils';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { InfoPlayerModal } from './InfoPlayerModal';

describe('InfoPlayerModal', () => {
  it('renders modal with player title and info for active position', () => {
    renderWithI18n(
      <InfoPlayerModal
        player={{ id: 'p1', name: 'Alice', kills: 2, misses: 1 }}
        active
        position="left"
        onClose={vi.fn()}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Статистика игрока Alice' });
    expect(screen.getByRole('heading', { name: 'Статистика игрока' })).toBeTruthy();
    expect(dialog.textContent).toContain('Alice');
    expect(dialog.querySelector('.player-info-container.left.active')).toBeTruthy();
  });

  it('calls onClose when close button is clicked', () => {
    const onClose = vi.fn();
    renderWithI18n(
      <InfoPlayerModal
        player={{ id: 'p2', name: 'Bob', kills: 0, misses: 3 }}
        active={false}
        position="right"
        onClose={onClose}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Закрыть' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
