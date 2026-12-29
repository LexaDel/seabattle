import { SocketRequestError } from '@/shared/api';
import { ERROR_CODES } from '@seabattle/game-protocol';
import { describe, expect, it } from 'vitest';

import { resolveIncomingInviteError } from './resolveIncomingInviteError';

describe('resolveIncomingInviteError', () => {
  it('keeps inline error only for non-terminal failure when invite is still PENDING in cache', () => {
    expect(resolveIncomingInviteError(new SocketRequestError('active', ERROR_CODES.CONFLICT), 'accept', true)).toEqual({
      action: 'inline',
      messageKey: 'friends.invite.error.acceptActiveGame',
    });
  });

  it('removes and notifies for terminal errors even if still cached', () => {
    expect(
      resolveIncomingInviteError(new SocketRequestError('not friends', ERROR_CODES.NOT_FRIENDS), 'accept', true),
    ).toEqual({ action: 'remove-and-notice', messageKey: 'friends.invite.error.notFriendsAccept' });
  });

  it('removes and notifies for non-terminal errors if invite was already removed by realtime push', () => {
    expect(
      resolveIncomingInviteError(new SocketRequestError('rate', ERROR_CODES.RATE_LIMITED), 'decline', false),
    ).toEqual({ action: 'remove-and-notice', messageKey: 'friends.error.rateLimited' });
  });
});
