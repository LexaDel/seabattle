import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { SegmentedControl } from './SegmentedControl';

const noop = vi.fn();

const VALUES = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
] as const;

describe('SegmentedControl', () => {
  it('renders options and marks the active value', () => {
    render(<SegmentedControl values={VALUES} activeValue="dark" onChange={noop} />);

    expect(screen.getByRole('button', { name: 'Dark' }).className).toContain('ui-segmented-control__item--active');
    expect(screen.getByRole('button', { name: 'Light' }).className).not.toContain('ui-segmented-control__item--active');
  });

  it('calls onChange with the selected value', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<SegmentedControl values={VALUES} activeValue="dark" onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: 'Light' }));

    expect(onChange).toHaveBeenCalledWith('light');
  });
});
