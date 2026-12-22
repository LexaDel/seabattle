import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef } from 'react';
import { describe, expect, it } from 'vitest';

import { useFocusTrap } from './useFocusTrap';

function Trap({ enabled = true }: { enabled?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, enabled);

  return (
    <div>
      <button type="button">before</button>
      <div ref={ref} tabIndex={-1} data-testid="trap">
        <button type="button">first</button>
        <button type="button">last</button>
      </div>
      <button type="button">after</button>
    </div>
  );
}

function EmptyTrap() {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, true);
  return (
    <div ref={ref} tabIndex={-1} data-testid="trap">
      no buttons
    </div>
  );
}

describe('useFocusTrap', () => {
  it('cycles focus inside the container', async () => {
    const user = userEvent.setup();
    render(<Trap />);

    screen.getByRole('button', { name: 'last' }).focus();
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'first' }));

    await user.tab({ shift: true });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'last' }));
  });

  it('focuses container when there are no focusable elements', async () => {
    const user = userEvent.setup();
    render(<EmptyTrap />);

    screen.getByTestId('trap').focus();
    await user.tab();

    expect(document.activeElement).toBe(screen.getByTestId('trap'));
  });

  it('does nothing when disabled', async () => {
    const user = userEvent.setup();
    render(<Trap enabled={false} />);

    screen.getByRole('button', { name: 'before' }).focus();
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'first' }));
  });

  it('wraps focus when active element is outside container', async () => {
    const user = userEvent.setup();
    render(<Trap />);

    screen.getByRole('button', { name: 'after' }).focus();
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'first' }));

    screen.getByRole('button', { name: 'before' }).focus();
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'last' }));
  });
});
