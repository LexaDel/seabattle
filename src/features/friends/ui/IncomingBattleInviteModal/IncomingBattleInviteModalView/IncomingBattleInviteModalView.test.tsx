import type { BattleInviteView } from '@seabattle/game-protocol';

import { I18nTestProvider } from '@/test/authTestUtils';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { IncomingBattleInviteModalView } from './index';

function makeInvite(name = 'Капитан_Немо'): BattleInviteView {
  return {
    id: 'inv-view-1',
    roomCode: 'ABCDEFGH',
    initiator: { userId: 'initiator-1', displayName: name },
    invitee: { userId: 'me', displayName: 'Я' },
    status: 'PENDING',
    createdAt: '2026-12-29T10:00:00.000Z',
    expiresAt: '2026-12-29T10:01:00.000Z',
    respondedAt: null,
    version: 0,
  };
}

type ViewProps = Parameters<typeof IncomingBattleInviteModalView>[0];

function renderTree(props: ViewProps) {
  return (
    <I18nTestProvider>
      <IncomingBattleInviteModalView {...props} />
    </I18nTestProvider>
  );
}

function renderView(overrides: Partial<Parameters<typeof IncomingBattleInviteModalView>[0]> = {}) {
  const props: Parameters<typeof IncomingBattleInviteModalView>[0] = {
    invite: makeInvite(),
    remainingSeconds: 45,
    isAccepting: false,
    isDeclining: false,
    onAccept: vi.fn(),
    onDecline: vi.fn(),
    ...overrides,
  };

  return { props, ...render(<I18nTestProvider>{<IncomingBattleInviteModalView {...props} />}</I18nTestProvider>) };
}

describe('IncomingBattleInviteModalView', () => {
  it('renders dialog with initiator name, countdown and aria labels; calls accept and decline', () => {
    const { props } = renderView();
    const dialog = screen.getByRole('dialog', { name: 'Приглашение в бой' });
    const title = within(dialog).getByText('Приглашение в бой');
    expect(dialog.getAttribute('aria-labelledby')).toBe(title.id);
    expect(dialog.getAttribute('aria-describedby')).toBeTruthy();
    expect(within(dialog).getByText('Капитан_Немо').tagName).toBe('STRONG');
    expect(dialog.textContent).toContain('Приглашение действует ещё 00:45');

    const accept = within(dialog).getByRole('button', { name: 'Принять' });
    const decline = within(dialog).getByRole('button', { name: 'Отклонить' });
    expect(document.activeElement).toBe(accept);

    fireEvent.click(accept);
    expect(props.onAccept).toHaveBeenCalledTimes(1);
    fireEvent.click(decline);
    expect(props.onDecline).toHaveBeenCalledTimes(1);
  });

  it('ignores Escape and backdrop clicks without accepting or closing silently', () => {
    const { props } = renderView();
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.keyDown(document.activeElement ?? document, { key: 'Escape' });

    const backdrop = document.querySelector('.incoming-battle-invite-modal-backdrop') as HTMLElement;
    fireEvent.mouseDown(backdrop);
    fireEvent.click(backdrop);

    expect(screen.getByRole('dialog', { name: 'Приглашение в бой' })).toBeTruthy();
    expect(props.onAccept).not.toHaveBeenCalled();
    expect(props.onDecline).not.toHaveBeenCalled();
  });

  it('traps Tab focus between buttons and returns focus to previous element on unmount', async () => {
    const user = userEvent.setup();
    const outside = document.createElement('button');
    outside.textContent = 'outside';
    document.body.appendChild(outside);
    outside.focus();

    const view = renderView();
    const accept = screen.getByRole('button', { name: 'Принять' });
    const decline = screen.getByRole('button', { name: 'Отклонить' });
    expect(document.activeElement).toBe(accept);

    await user.tab();
    expect(document.activeElement).toBe(decline);
    await user.tab();
    expect(document.activeElement).toBe(accept);
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(decline);

    view.unmount();
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });

  it('exposes aria names and restores focus inside dialog after busy if focus dropped outside or on dialog', () => {
    const outside = document.createElement('button');
    outside.type = 'button';
    outside.textContent = 'outside-trigger';
    document.body.appendChild(outside);
    outside.focus();

    const baseProps: ViewProps = {
      invite: makeInvite(),
      remainingSeconds: 40,
      isAccepting: false,
      isDeclining: false,
      onAccept: vi.fn(),
      onDecline: vi.fn(),
    };

    const view = render(renderTree(baseProps));
    const dialog = screen.getByRole('dialog', { name: 'Приглашение в бой' });
    const accept = screen.getByRole('button', { name: 'Принять' });

    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBe(
      document.getElementById(dialog.getAttribute('aria-labelledby') ?? '')?.id,
    );
    const describedById = dialog.getAttribute('aria-describedby') ?? '';
    expect(document.getElementById(describedById)?.textContent).toContain('Капитан_Немо');
    expect(accept.getAttribute('aria-label')).toBe('Принять');
    expect(screen.getByRole('button', { name: 'Отклонить' }).getAttribute('aria-label')).toBe('Отклонить');
    expect(document.activeElement).toBe(accept);

    // Focus stays on a control already inside dialog -> not forced away
    view.rerender(renderTree({ ...baseProps, isAccepting: true }));
    view.rerender(renderTree(baseProps));
    expect(document.activeElement).toBe(accept);

    // Browser dropped focus to body on disabled -> restored to Accept after busy ends
    view.rerender(renderTree({ ...baseProps, isDeclining: true }));
    outside.focus();
    outside.blur();
    expect(document.activeElement).toBe(document.body);
    view.rerender(renderTree(baseProps));
    expect(document.activeElement).toBe(accept);

    // Focus on dialog container itself -> moved to Accept action
    view.rerender(renderTree({ ...baseProps, isAccepting: true }));
    dialog.focus();
    view.rerender(renderTree(baseProps));
    expect(document.activeElement).toBe(accept);

    // Focus escaped to outside element -> brought back inside dialog
    view.rerender(renderTree({ ...baseProps, isDeclining: true }));
    outside.focus();
    view.rerender(renderTree(baseProps));
    expect(document.activeElement).toBe(accept);

    view.unmount();
    outside.remove();
  });

  it('shows pending states and disables both buttons while busy', () => {
    const accepting = renderView({ isAccepting: true });
    expect(screen.getByRole('button', { name: 'Принимаем…' })).toHaveProperty('disabled', true);
    expect(screen.getByRole('button', { name: 'Принимаем…' }).getAttribute('aria-busy')).toBe('true');
    expect(screen.getByRole('button', { name: 'Отклонить' })).toHaveProperty('disabled', true);
    expect(screen.getByRole('status').textContent).toBe('Принимаем приглашение и подключаем вас к комнате…');
    accepting.unmount();

    renderView({ isDeclining: true });
    expect(screen.getByRole('button', { name: 'Принять' })).toHaveProperty('disabled', true);
    expect(screen.getByRole('button', { name: 'Отклоняем…' })).toHaveProperty('disabled', true);
  });

  it('shows queue position label only when multiple invites are queued', () => {
    const multi = renderView({ queueSize: 3 });
    expect(screen.getByText('Приглашение 1 из 3')).toBeTruthy();
    multi.unmount();

    renderView({ queueSize: 1 });
    expect(screen.queryByText('Приглашение 1 из 1')).toBeNull();
  });

  it('renders localized error Alert and supports long initiator names', () => {
    renderView({
      invite: makeInvite('ОченьДлинноеИмяИгрокаБезПробеловКотороеНеПомещаетсяВСтроку'),
      errorMessageKey: 'friends.invite.error.acceptActiveGame',
    });
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('У вас уже есть активная партия или комната');
    expect(screen.getByText('ОченьДлинноеИмяИгрокаБезПробеловКотороеНеПомещаетсяВСтроку')).toBeTruthy();
  });
});
