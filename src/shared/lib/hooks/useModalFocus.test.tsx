import { render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { describe, expect, it } from 'vitest';

import { useModalFocus } from './useModalFocus';

function Modal({ withInitial = false }: { withInitial?: boolean }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useModalFocus(dialogRef, withInitial ? closeRef : undefined);

  return (
    <div ref={dialogRef} tabIndex={-1} data-testid="dialog">
      <button ref={closeRef} type="button">
        close
      </button>
    </div>
  );
}

describe('useModalFocus', () => {
  it('focuses dialog and restores previous focus on unmount', () => {
    const trigger = document.createElement('button');
    trigger.textContent = 'trigger';
    document.body.append(trigger);
    trigger.focus();

    const { unmount } = render(<Modal />);
    expect(document.activeElement).toBe(screen.getByTestId('dialog'));

    unmount();
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });

  it('focuses initial focus ref when provided', () => {
    render(<Modal withInitial />);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'close' }));
  });

  it('does not restore focus when previous element is disconnected', () => {
    const trigger = document.createElement('button');
    trigger.textContent = 'trigger';
    document.body.append(trigger);
    trigger.focus();

    const { unmount } = render(<Modal />);
    trigger.remove();
    expect(() => unmount()).not.toThrow();
  });
});
