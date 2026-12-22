import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useLockAppContainer } from './useLockAppContainer';

function Locker({ containerId }: { containerId?: string }) {
  useLockAppContainer(containerId);
  return null;
}

describe('useLockAppContainer', () => {
  it('sets and restores inert on the app container', () => {
    const root = document.createElement('div');
    root.id = 'container';
    document.body.append(root);

    const { unmount } = render(<Locker />);
    expect(root.inert).toBe(true);

    unmount();
    expect(root.inert).toBe(false);
    root.remove();
  });

  it('does nothing when container is missing', () => {
    const { unmount } = render(<Locker containerId="missing" />);
    expect(() => unmount()).not.toThrow();
  });

  it('keeps container inert until last locker unmounts', () => {
    const root = document.createElement('div');
    root.id = 'container';
    document.body.append(root);

    const first = render(<Locker />);
    const second = render(<Locker />);
    expect(root.inert).toBe(true);

    first.unmount();
    expect(root.inert).toBe(true);

    second.unmount();
    expect(root.inert).toBe(false);
    root.remove();
  });
});
