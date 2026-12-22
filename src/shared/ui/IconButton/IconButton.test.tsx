import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { IconButton } from './IconButton';

describe('IconButton', () => {
  it('renders a button with children and aria-label', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();

    render(
      <IconButton aria-label="Показать подсказку" onClick={onClick}>
        ?
      </IconButton>,
    );

    const button = screen.getByRole('button', { name: 'Показать подсказку' });
    expect(button.textContent).toBe('?');
    expect(button.className).toContain('ui-icon-button');
    expect(button.className).toContain('ui-icon-button--sm');

    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('supports size and extra className', () => {
    render(
      <IconButton aria-label="Info" size="md" className="extra">
        i
      </IconButton>,
    );

    const button = screen.getByRole('button', { name: 'Info' });
    expect(button.className).toContain('ui-icon-button--md');
    expect(button.className).toContain('extra');
  });
});
