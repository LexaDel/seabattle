import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { Popover } from './Popover';

describe('Popover', () => {
  it('opens and closes by trigger click', async () => {
    const user = userEvent.setup();

    render(
      <Popover trigger="Open">
        <button type="button">Item</button>
      </Popover>,
    );

    const trigger = screen.getByRole('button', { name: 'Open' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('menu')).toBeNull();

    await user.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('menu')).not.toBeNull();

    await user.click(trigger);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('closes on Escape and returns focus to trigger', async () => {
    const user = userEvent.setup();

    render(
      <Popover trigger="Open">
        <button type="button">Item</button>
      </Popover>,
    );

    const trigger = screen.getByRole('button', { name: 'Open' });
    await user.click(trigger);
    expect(screen.getByRole('menu')).not.toBeNull();

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('closes on outside click', async () => {
    const user = userEvent.setup();

    render(
      <div>
        <Popover trigger="Open">
          <button type="button">Item</button>
        </Popover>
        <button type="button">Outside</button>
      </div>,
    );

    await user.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getByRole('menu')).not.toBeNull();

    await user.click(screen.getByRole('button', { name: 'Outside' }));

    expect(screen.queryByRole('menu')).toBeNull();
  });
});
