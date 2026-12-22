import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { useClickOutside } from './useClickOutside';

function TestComponent({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(true);

  useClickOutside({ ref, isActive: active, onClose });

  return (
    <div>
      <div ref={ref} data-testid="inside">
        inside
        <button type="button" onClick={() => setActive(false)}>
          deactivate
        </button>
      </div>
      <button type="button" data-testid="outside">
        outside
      </button>
    </div>
  );
}

describe('useClickOutside', () => {
  it('calls onClose on outside mousedown and Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<TestComponent onClose={onClose} />);

    await user.click(screen.getByTestId('outside'));
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('does not call onClose for inside click or when inactive', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<TestComponent onClose={onClose} />);

    await user.click(screen.getByTestId('inside'));
    expect(onClose).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'deactivate' }));
    await user.click(screen.getByTestId('outside'));
    expect(onClose).not.toHaveBeenCalled();
  });
});
