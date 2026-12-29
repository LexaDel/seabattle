import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { BottomSheet } from '../../ui/BottomSheet';
import { Modal } from '../../ui/Modal';
import { openModalRegistry } from './openModalRegistry';
import { useOpenModalIds } from './useOpenModalIds';

const noop = vi.fn();

function ModalProbe() {
  const ids = useOpenModalIds();
  return <div data-testid="modal-ids">{ids.join(',')}</div>;
}

describe('openModalRegistry and useOpenModalIds', () => {
  it('tracks Modal and open BottomSheet instances reactively', () => {
    const view = render(<ModalProbe />);
    expect(screen.getByTestId('modal-ids').textContent).toBe('');

    view.rerender(
      <>
        <ModalProbe />
        <Modal instanceId="modal-a" ariaLabel="A">
          A
        </Modal>
        <Modal instanceId="modal-b" ariaLabel="B">
          B
        </Modal>
        <BottomSheet isOpen={false} onClose={noop} title="Closed">
          x
        </BottomSheet>
      </>,
    );
    expect(screen.getByTestId('modal-ids').textContent).toBe('modal-a,modal-b');

    view.rerender(
      <>
        <ModalProbe />
        <BottomSheet isOpen onClose={noop} title="Sheet">
          x
        </BottomSheet>
        <Modal instanceId="modal-a" ariaLabel="A">
          A
        </Modal>
      </>,
    );
    const ids = (screen.getByTestId('modal-ids').textContent ?? '').split(',');
    expect(ids).toHaveLength(2);
    expect(ids).toContain('modal-a');
    expect(ids.some((id) => id !== 'modal-a')).toBe(true);

    view.unmount();
    expect(openModalRegistry.getSnapshot()).toEqual([]);
  });

  it('keeps id registered until all duplicate registrations are released and snapshot reference is stable', () => {
    const listener = vi.fn();
    const unsubscribe = openModalRegistry.subscribe(listener);
    const off1 = openModalRegistry.register('dup-1');
    const off2 = openModalRegistry.register('dup-1');
    const snapAfterBoth = openModalRegistry.getSnapshot();

    expect(snapAfterBoth).toContain('dup-1');
    expect(openModalRegistry.getSnapshot()).toBe(snapAfterBoth);
    expect(listener).toHaveBeenCalledTimes(1);

    off1();
    expect(openModalRegistry.getSnapshot()).toBe(snapAfterBoth);
    expect(listener).toHaveBeenCalledTimes(1);

    off2();
    expect(openModalRegistry.getSnapshot()).not.toContain('dup-1');
    expect(listener).toHaveBeenCalledTimes(2);

    openModalRegistry.register('dup-1')();
    off1();
    off2();
    unsubscribe();
  });
});
