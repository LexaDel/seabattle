import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { BottomSheet } from './BottomSheet';

const noop = vi.fn();

describe('BottomSheet', () => {
  it('renders dialog when open', () => {
    render(
      <BottomSheet isOpen onClose={noop} title="Выбор языка">
        Content
      </BottomSheet>,
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(screen.getByText('Выбор языка')).not.toBeNull();
    expect(screen.getByText('Content')).not.toBeNull();
  });

  it('closes on Escape and overlay click', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <BottomSheet isOpen onClose={onClose} title="Title">
        Content
      </BottomSheet>,
    );

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);

    const overlay = document.querySelector('.ui-bottom-sheet__overlay');
    expect(overlay).not.toBeNull();

    if (overlay instanceof HTMLElement) {
      await user.click(overlay);
    }

    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('does not render when closed', () => {
    render(
      <BottomSheet isOpen={false} onClose={noop} title="Title">
        Content
      </BottomSheet>,
    );

    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
