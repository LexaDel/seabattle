import type { ReactNode } from 'react';

import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen } from '@testing-library/react';
const renderModal = (ui: ReactNode) =>
  render(ui, { wrapper: ({ children }: { children: ReactNode }) => <I18nTestProvider>{children}</I18nTestProvider> });
import userEvent from '@testing-library/user-event';
import { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Modal } from './Modal';

const InitialFocusTarget = () => {
  const ref = useRef<HTMLButtonElement>(null);

  return (
    <Modal ariaLabel="Тест" initialFocusRef={ref}>
      <button type="button" ref={ref}>
        Целевая
      </button>
    </Modal>
  );
};

describe('Modal', () => {
  it('renders a dialog with aria attributes', () => {
    renderModal(
      <Modal ariaLabel="Тестовое окно">
        <p>Содержимое</p>
      </Modal>,
    );

    const dialog = screen.getByRole('dialog', { name: 'Тестовое окно' });

    expect(dialog).toBeTruthy();
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(screen.getByText('Содержимое')).toBeTruthy();
  });

  it('removes inert from app container before restoring focus to trigger on close', () => {
    const root = document.createElement('div');
    root.id = 'container';
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.textContent = 'trigger';
    root.appendChild(trigger);
    document.body.appendChild(root);

    const inertFlagsOnFocus: boolean[] = [];
    trigger.addEventListener('focus', () => {
      inertFlagsOnFocus.push(root.inert);
    });
    trigger.focus();

    const view = renderModal(
      <Modal ariaLabel="Возврат фокуса" showCloseButton onClose={vi.fn()}>
        <p>Тело</p>
      </Modal>,
    );
    expect(root.inert).toBe(true);

    view.unmount();
    expect(root.inert).toBe(false);
    expect(document.activeElement).toBe(trigger);
    expect(inertFlagsOnFocus.at(-1)).toBe(false);

    root.remove();
  });

  it('renders a dialog labelled by an external element', () => {
    renderModal(
      <Modal ariaLabelledBy="title-id" ariaDescribedBy="desc-id">
        <h2 id="title-id">Заголовок</h2>
        <p id="desc-id">Описание</p>
      </Modal>,
    );

    const dialog = screen.getByRole('dialog', { name: 'Заголовок' });

    expect(dialog.getAttribute('aria-labelledby')).toBe('title-id');
    expect(dialog.getAttribute('aria-describedby')).toBe('desc-id');
  });

  it('closes with the close button', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    renderModal(
      <Modal ariaLabel="Тест" showCloseButton onClose={onClose}>
        <p>Содержимое</p>
      </Modal>,
    );

    await user.click(screen.getByRole('button', { name: 'Закрыть' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape by default', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    renderModal(
      <Modal ariaLabel="Тест" onClose={onClose}>
        <p>Содержимое</p>
      </Modal>,
    );

    await user.keyboard('{Escape}');

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not close on Escape when disabled', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    renderModal(
      <Modal ariaLabel="Тест" onClose={onClose} closeOnEscape={false}>
        <p>Содержимое</p>
      </Modal>,
    );

    await user.keyboard('{Escape}');

    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes on backdrop click by default', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    renderModal(
      <Modal ariaLabel="Тест" onClose={onClose}>
        <p>Содержимое</p>
      </Modal>,
    );

    const backdrop = document.body.querySelector('.modal') as HTMLElement;

    await user.click(backdrop);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not close on backdrop click when disabled', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    renderModal(
      <Modal ariaLabel="Тест" onClose={onClose} closeOnBackdropClick={false}>
        <p>Содержимое</p>
      </Modal>,
    );

    const backdrop = document.body.querySelector('.modal') as HTMLElement;

    await user.click(backdrop);

    expect(onClose).not.toHaveBeenCalled();
  });

  it('traps Tab focus inside the dialog', async () => {
    const user = userEvent.setup();

    renderModal(
      <Modal ariaLabel="Тест">
        <button type="button">Первый</button>
        <button type="button">Второй</button>
      </Modal>,
    );

    const firstButton = screen.getByRole('button', { name: 'Первый' });
    const secondButton = screen.getByRole('button', { name: 'Второй' });

    firstButton.focus();
    await user.tab();
    expect(document.activeElement).toBe(secondButton);

    await user.tab();
    expect(document.activeElement).toBe(firstButton);

    await user.tab({ shift: true });
    expect(document.activeElement).toBe(secondButton);
  });

  it('returns focus to the previously focused element on unmount', () => {
    const { rerender } = renderModal(<button type="button">Открыть</button>);
    const trigger = screen.getByRole('button', { name: 'Открыть' });

    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    rerender(
      <>
        <button type="button">Открыть</button>
        <Modal ariaLabel="Тест">
          <button type="button">Внутри</button>
        </Modal>
      </>,
    );

    rerender(<button type="button">Открыть</button>);
    expect(document.activeElement).toBe(trigger);
  });

  it('focuses the initial focus ref on open', () => {
    renderModal(<InitialFocusTarget />);

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Целевая' }));
  });

  it('sets inert on the app container while open and restores it on unmount', () => {
    const { rerender } = renderModal(
      <>
        <div id="container">App</div>
        <Modal ariaLabel="Тест">
          <p>Содержимое</p>
        </Modal>
      </>,
    );

    const appContainer = document.getElementById('container');

    expect(appContainer?.inert).toBe(true);

    rerender(<div id="container">App</div>);

    expect(appContainer?.inert).toBe(false);
  });
});
