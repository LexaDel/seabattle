import type { MouseEvent } from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Switch } from './index';

describe('Switch', () => {
  it('renders switch role with type=button, aria-checked and thumb', () => {
    const { container } = render(<Switch checked aria-label="Офлайн" />);

    const switchEl = screen.getByRole('switch', { name: 'Офлайн' });
    expect(switchEl.getAttribute('aria-checked')).toBe('true');
    expect(switchEl.getAttribute('type')).toBe('button');
    expect((switchEl as HTMLButtonElement).disabled).toBe(false);

    const thumb = container.querySelector('.ui-switch__thumb');
    expect(thumb).not.toBeNull();
    expect(thumb?.getAttribute('aria-hidden')).toBe('true');
  });

  it('calls onChange with next value in controlled mode without flipping state internally', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(<Switch checked={false} onChange={onChange} aria-label="Свитч" />);

    const switchEl = screen.getByRole('switch');
    await user.click(switchEl);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(true);
    expect(switchEl.getAttribute('aria-checked')).toBe('false');

    rerender(<Switch checked onChange={onChange} aria-label="Свитч" />);
    expect(switchEl.getAttribute('aria-checked')).toBe('true');

    await user.click(switchEl);
    expect(onChange).toHaveBeenLastCalledWith(false);
  });

  it('supports uncontrolled mode with defaultChecked and keyboard toggle', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Switch defaultChecked={false} onChange={onChange} aria-label="Свитч" />);

    const switchEl = screen.getByRole('switch');
    await user.tab();
    expect(document.activeElement).toBe(switchEl);

    await user.keyboard(' ');
    expect(switchEl.getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(switchEl);

    await user.keyboard('{Enter}');
    expect(switchEl.getAttribute('aria-checked')).toBe('false');
    expect(onChange).toHaveBeenNthCalledWith(1, true);
    expect(onChange).toHaveBeenNthCalledWith(2, false);
  });

  it('does not call onChange when natively disabled', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Switch disabled onChange={onChange} aria-label="Свитч" />);

    const switchEl = screen.getByRole('switch') as HTMLButtonElement;
    expect(switchEl.disabled).toBe(true);
    expect(switchEl.getAttribute('aria-disabled')).toBeNull();

    await user.click(switchEl);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('blocks toggles in busy state via aria-disabled without losing keyboard focus', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(<Switch defaultChecked={false} onChange={onChange} aria-label="Свитч" />);

    const switchEl = screen.getByRole('switch') as HTMLButtonElement;
    await user.tab();
    expect(document.activeElement).toBe(switchEl);

    rerender(<Switch defaultChecked={false} busy onChange={onChange} aria-label="Свитч" />);

    expect(switchEl.disabled).toBe(false);
    expect(switchEl.getAttribute('aria-busy')).toBe('true');
    expect(switchEl.getAttribute('aria-disabled')).toBe('true');
    expect(switchEl.className).toContain('ui-switch--busy');
    expect(document.activeElement).toBe(switchEl);

    await user.keyboard(' ');
    await user.click(switchEl);
    expect(onChange).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(switchEl);

    rerender(<Switch defaultChecked={false} onChange={onChange} aria-label="Свитч" />);
    expect(switchEl.getAttribute('aria-busy')).toBeNull();
    expect(switchEl.getAttribute('aria-disabled')).toBeNull();

    await user.keyboard(' ');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(switchEl);
  });

  it('respects defaultPrevented on custom onClick and merges className and ARIA props', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onClick = vi.fn((event: MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
    });

    render(
      <Switch
        onClick={onClick}
        onChange={onChange}
        className="custom-switch"
        aria-labelledby="label-id"
        aria-describedby="desc-id"
      />,
    );

    const switchEl = screen.getByRole('switch');
    expect(switchEl.className).toContain('ui-switch');
    expect(switchEl.className).toContain('custom-switch');
    expect(switchEl.getAttribute('aria-labelledby')).toBe('label-id');
    expect(switchEl.getAttribute('aria-describedby')).toBe('desc-id');

    await user.click(switchEl);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('forwards ref to the underlying button', () => {
    const ref = vi.fn();
    render(<Switch ref={ref} aria-label="Свитч" />);

    expect(ref).toHaveBeenCalledWith(expect.any(HTMLButtonElement));
  });
});
