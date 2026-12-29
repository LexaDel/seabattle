import type { FormEvent } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ModalActions } from './index';

describe('ModalActions', () => {
  it('renders only primary button when secondaryAction is omitted and applies align modifier', () => {
    const onClick = vi.fn();
    const { container } = render(
      <ModalActions align="stretch" className="custom" primaryAction={{ label: 'Закрыть', onClick }} />,
    );

    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.textContent).toBe('Закрыть');
    expect(buttons[0]?.classList.contains('ui-button--primary')).toBe(true);

    const actions = container.querySelector('.ui-modal-actions') as HTMLElement;
    expect(actions.classList.contains('ui-modal-actions--stretch')).toBe(true);
    expect(actions.classList.contains('ui-modal-actions--stack-mobile')).toBe(false);
    expect(actions.classList.contains('custom')).toBe(true);

    fireEvent.click(buttons[0] as HTMLElement);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders secondary before primary in DOM order with default variants', () => {
    render(
      <ModalActions secondaryAction={{ label: 'Отклонить' }} primaryAction={{ label: 'Принять', variant: 'danger' }} />,
    );

    const buttons = screen.getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual(['Отклонить', 'Принять']);
    expect(buttons[0]?.classList.contains('ui-button--secondary')).toBe(true);
    expect(buttons[1]?.classList.contains('ui-button--danger')).toBe(true);
  });

  it('supports between, end, start and center align variants and stackOnMobile', () => {
    const betweenView = render(<ModalActions align="between" stackOnMobile primaryAction={{ label: 'ОК' }} />);
    const betweenEl = betweenView.container.querySelector('.ui-modal-actions') as HTMLElement;
    expect(betweenEl.classList.contains('ui-modal-actions--between')).toBe(true);
    expect(betweenEl.classList.contains('ui-modal-actions--stack-mobile')).toBe(true);
    betweenView.unmount();

    const endView = render(<ModalActions primaryAction={{ label: 'ОК' }} />);
    expect(endView.container.querySelector('.ui-modal-actions--end')).not.toBeNull();
    endView.unmount();

    const startView = render(<ModalActions align="start" primaryAction={{ label: 'ОК' }} />);
    expect(startView.container.querySelector('.ui-modal-actions--start')).not.toBeNull();
    startView.unmount();

    const centerView = render(<ModalActions align="center" primaryAction={{ label: 'ОК' }} />);
    expect(centerView.container.querySelector('.ui-modal-actions--center')).not.toBeNull();
  });

  it('merges custom className from action items onto buttons', () => {
    render(
      <ModalActions
        align="center"
        secondaryAction={{ label: 'Вторичная', className: 'sec-custom' }}
        primaryAction={{ label: 'ОК', className: 'pri-custom' }}
      />,
    );
    expect(screen.getByRole('button', { name: 'Вторичная' }).classList.contains('sec-custom')).toBe(true);
    expect(screen.getByRole('button', { name: 'ОК' }).classList.contains('pri-custom')).toBe(true);
  });

  it('supports native disabled, ariaDisabled, busy and button refs', () => {
    const primaryRef = createRef<HTMLButtonElement>();
    const secondaryRef = createRef<HTMLButtonElement>();

    render(
      <ModalActions
        secondaryAction={{ label: 'Отмена', ariaDisabled: true, ref: secondaryRef }}
        primaryAction={{ label: 'Отправляем…', disabled: true, busy: true, ref: primaryRef }}
      />,
    );

    const cancel = screen.getByRole('button', { name: 'Отмена' });
    expect(cancel.getAttribute('aria-disabled')).toBe('true');
    expect(cancel.classList.contains('ui-modal-actions__button--aria-disabled')).toBe(true);
    expect(cancel.hasAttribute('disabled')).toBe(false);

    const primary = screen.getByRole('button', { name: 'Отправляем…' });
    expect(primary.hasAttribute('disabled')).toBe(true);
    expect(primary.getAttribute('aria-busy')).toBe('true');
    expect(primary.getAttribute('aria-disabled')).toBeNull();

    expect(primaryRef.current).toBe(primary);
    expect(secondaryRef.current).toBe(cancel);
  });

  it('supports submit buttons without onClick inside forms', () => {
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <ModalActions primaryAction={{ label: 'Отправить', type: 'submit' }} />
      </form>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Отправить' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
