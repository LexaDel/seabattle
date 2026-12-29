import type { MessageKey } from '@/shared/i18n';

import type { BattleInviteErrorContext } from './battleInviteErrors';

import { getBattleInviteErrorMessage } from './battleInviteErrors';
import { isTerminalBattleInviteActionError } from './isTerminalBattleInviteActionError';

export type IncomingInviteErrorResolution =
  | { action: 'inline'; messageKey: MessageKey }
  | { action: 'remove-and-notice'; messageKey: MessageKey };

export function resolveIncomingInviteError(
  error: unknown,
  context: BattleInviteErrorContext,
  isStillPending: boolean,
): IncomingInviteErrorResolution {
  const messageKey = getBattleInviteErrorMessage(error, context);

  if (!isTerminalBattleInviteActionError(error) && isStillPending) {
    return { action: 'inline', messageKey };
  }

  return { action: 'remove-and-notice', messageKey };
}
