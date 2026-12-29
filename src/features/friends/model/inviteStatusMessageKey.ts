import type { MessageKey } from '@/shared/i18n';
import type { BattleInviteStatusView } from '@seabattle/game-protocol';

export function getBattleInviteStatusMessageKey(status: Exclude<BattleInviteStatusView, 'PENDING'>): MessageKey {
  switch (status) {
    case 'ACCEPTED':
      return 'friends.invite.status.accepted';
    case 'DECLINED':
      return 'friends.invite.status.declined';
    case 'CANCELLED':
      return 'friends.invite.status.cancelled';
    case 'EXPIRED':
      return 'friends.invite.status.expired';
  }
}
