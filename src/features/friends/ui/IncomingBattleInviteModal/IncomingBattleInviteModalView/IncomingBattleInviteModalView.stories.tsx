import type { BattleInviteView } from '@seabattle/game-protocol';
import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { IncomingBattleInviteModalView } from './IncomingBattleInviteModalView';

function makeInvite(initiatorName = 'Морской_Волк'): BattleInviteView {
  return {
    id: 'story-incoming-invite-1',
    roomCode: 'ABCDEFGH',
    initiator: { userId: 'story-initiator-1', displayName: initiatorName },
    invitee: { userId: 'story-invitee-1', displayName: 'Капитан' },
    status: 'PENDING',
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 45_000).toISOString(),
    respondedAt: null,
    version: 0,
  };
}

const meta = {
  title: 'Features/Friends/IncomingBattleInviteModalView',
  component: IncomingBattleInviteModalView,
  parameters: {
    layout: 'fullscreen',
  },
  args: {
    invite: makeInvite(),
    remainingSeconds: 45,
    isAccepting: false,
    isDeclining: false,
    onAccept: fn(),
    onDecline: fn(),
  },
} satisfies Meta<typeof IncomingBattleInviteModalView>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dialog = await body.findByRole('dialog', { name: 'Приглашение в бой' });

    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog.getAttribute('aria-labelledby')).toBeTruthy();
    await expect(dialog.getAttribute('aria-describedby')).toBeTruthy();
    await expect(dialog).toHaveTextContent('Морской_Волк');
    await expect(dialog).toHaveTextContent('00:45');

    const accept = body.getByRole('button', { name: 'Принять' });
    const decline = body.getByRole('button', { name: 'Отклонить' });
    await waitFor(() => expect(accept).toHaveFocus());

    await userEvent.keyboard('{Escape}');
    await expect(body.getByRole('dialog', { name: 'Приглашение в бой' })).toBeVisible();

    await userEvent.click(decline);
    await expect(args.onDecline).toHaveBeenCalledTimes(1);

    accept.focus();
    await userEvent.keyboard('{Enter}');
    await expect(args.onAccept).toHaveBeenCalledTimes(1);
  },
};

export const QueueMultiple: Story = {
  args: {
    queueSize: 3,
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dialog = await body.findByRole('dialog', { name: 'Приглашение в бой' });

    await expect(dialog).toHaveTextContent('Приглашение 1 из 3');
  },
};

export const ErrorState: Story = {
  args: {
    errorMessageKey: 'friends.invite.error.acceptActiveGame',
    remainingSeconds: 30,
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const alert = await body.findByRole('alert');

    await expect(alert).toHaveTextContent('У вас уже есть активная партия или комната');
    await expect(body.getByRole('button', { name: 'Принять' })).toBeEnabled();
    await expect(body.getByRole('button', { name: 'Отклонить' })).toBeEnabled();
  },
};

export const AcceptingPending: Story = {
  args: {
    isAccepting: true,
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await body.findByRole('dialog', { name: 'Приглашение в бой' });

    await expect(body.getByRole('button', { name: 'Принимаем…' })).toBeDisabled();
    await expect(body.getByRole('button', { name: 'Принимаем…' })).toHaveAttribute('aria-busy', 'true');
    await expect(body.getByRole('button', { name: 'Отклонить' })).toBeDisabled();
    await expect(body.getByRole('status')).toHaveTextContent('Принимаем приглашение и подключаем вас к комнате…');
  },
};

export const DecliningPending: Story = {
  args: {
    isDeclining: true,
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await body.findByRole('dialog', { name: 'Приглашение в бой' });

    await expect(body.getByRole('button', { name: 'Принять' })).toBeDisabled();
    await expect(body.getByRole('button', { name: 'Отклоняем…' })).toBeDisabled();
  },
};

export const LongNameMobile: Story = {
  args: {
    invite: makeInvite('ОченьДлинноеИмяИгрокаДляПроверкиПереносаСтрокВМодальномОкне'),
    remainingSeconds: 9,
  },
  parameters: {
    viewport: { defaultViewport: 'mobile360' },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dialog = await body.findByRole('dialog', { name: 'Приглашение в бой' });
    const view = canvasElement.ownerDocument.defaultView;

    await expect(dialog).toHaveTextContent('ОченьДлинноеИмяИгрокаДляПроверкиПереносаСтрокВМодальномОкне');
    await expect(dialog).toHaveTextContent('00:09');
    await expect(dialog.getBoundingClientRect().width).toBeLessThanOrEqual(view?.innerWidth ?? 360);
  },
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dialog = await body.findByRole('dialog', { name: 'Приглашение в бой' });

    await expect(dialog).toBeVisible();
    await expect(body.getByRole('button', { name: 'Принять' })).toBeEnabled();
  },
};
