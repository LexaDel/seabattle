import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Checkbox } from './Checkbox';

describe('Checkbox', () => {
  it('renders label and native checkbox input', () => {
    render(<Checkbox label="Запомнить меня" />);

    const checkbox = screen.getByLabelText('Запомнить меня');

    expect(checkbox.tagName).toBe('INPUT');
    expect((checkbox as HTMLInputElement).type).toBe('checkbox');
  });

  it('supports keyboard focus and toggling', async () => {
    const onChange = vi.fn();
    render(<Checkbox label="Запомнить меня" onChange={onChange} />);

    const checkbox = screen.getByLabelText('Запомнить меня') as HTMLInputElement;

    await userEvent.tab();
    expect(document.activeElement).toBe(checkbox);

    await userEvent.keyboard(' ');
    expect(checkbox.checked).toBe(true);
    expect(onChange).toHaveBeenCalled();
  });

  it('supports disabled state and forwards ref', () => {
    const ref = createRef<HTMLInputElement>();

    render(<Checkbox ref={ref} label="Запомнить меня" disabled />);

    const checkbox = screen.getByLabelText('Запомнить меня') as HTMLInputElement;
    expect(checkbox.disabled).toBe(true);
    expect(ref.current).toBe(checkbox);
  });
});
