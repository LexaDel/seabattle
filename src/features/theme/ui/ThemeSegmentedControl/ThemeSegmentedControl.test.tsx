import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ThemeSegmentedControl } from './ThemeSegmentedControl';

vi.mock('@/shared/i18n', () => ({
  useTranslation: () => (key: string) => (key === 'theme.dark' ? 'Тёмная' : 'Светлая'),
}));

const noop = vi.fn();

describe('ThemeSegmentedControl', () => {
  it('renders theme options and active value', () => {
    render(<ThemeSegmentedControl theme="dark" onChange={noop} />);

    expect(screen.getByRole('button', { name: 'Тёмная' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Светлая' }).getAttribute('aria-pressed')).toBe('false');
  });

  it('calls onChange when theme is switched', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<ThemeSegmentedControl theme="dark" onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: 'Светлая' }));

    expect(onChange).toHaveBeenCalledWith('light');
  });
});
