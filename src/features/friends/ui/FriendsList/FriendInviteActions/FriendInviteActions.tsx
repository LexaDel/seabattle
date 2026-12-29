import type { BattleInviteView } from '@seabattle/game-protocol';
import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { formatCountdown, useCountdown } from '@/shared/lib';
import { Button, Icon, Typography } from '@/shared/ui';

import { getBattleInviteStatusMessageKey } from '../../../model';

import './FriendInviteActions.scss';

export interface FriendInviteActionsProps {
  friendOnline: boolean;
  friendUserId: string;
  outgoingInvite: BattleInviteView | null;
  activeInviteUserId: string | null;
  isInviteSending: boolean;
  isTargetSending: boolean;
  isCancellingInvite: boolean;
  remainingSecondsOverride?: number;
  reasonId: string;
  onInvite: () => void;
  onCancelInvite: () => void;
  onRemove: () => void;
}

export const FriendInviteActions: FC<FriendInviteActionsProps> = ({
  friendOnline,
  friendUserId,
  outgoingInvite,
  activeInviteUserId,
  isInviteSending,
  isTargetSending,
  isCancellingInvite,
  remainingSecondsOverride,
  reasonId,
  onInvite,
  onCancelInvite,
  onRemove,
}) => {
  const t = useTranslation();
  const isPendingInvite = outgoingInvite !== null && outgoingInvite.status === 'PENDING';
  const countedSeconds = useCountdown(isPendingInvite ? outgoingInvite.expiresAt : null);
  const remainingSeconds = remainingSecondsOverride ?? countedSeconds;
  const isRowActivePending = isPendingInvite && remainingSeconds > 0;
  const isOtherActiveInvite = activeInviteUserId !== null && activeInviteUserId !== friendUserId;
  const isInviteDisabled = !friendOnline || isOtherActiveInvite || isInviteSending;
  const disabledReason = !friendOnline
    ? t('friends.error.friendOffline')
    : isInviteSending
      ? t('friends.invite.sendingHint')
      : t('friends.list.otherInviteHint');

  let inviteStatusText: string | null = null;
  if (outgoingInvite !== null) {
    if (isRowActivePending) {
      inviteStatusText = t('friends.invite.sentWithTimer', { time: formatCountdown(remainingSeconds) });
    } else if (outgoingInvite.status !== 'PENDING') {
      inviteStatusText = t(getBattleInviteStatusMessageKey(outgoingInvite.status));
    } else {
      inviteStatusText = t('friends.invite.status.expired');
    }
  }

  return (
    <>
      <div className="friends-list__actions">
        {isRowActivePending ? (
          <Button
            size="small"
            variant="secondary"
            className="friends-list__cancel-invite friends-list__action"
            icon={<Icon name="close" />}
            aria-label={isCancellingInvite ? t('friends.invite.cancelling') : t('friends.invite.cancel')}
            disabled={isCancellingInvite}
            onClick={onCancelInvite}
          >
            {isCancellingInvite ? t('friends.invite.cancelling') : t('friends.invite.cancel')}
          </Button>
        ) : (
          <Button
            size="small"
            variant="secondary"
            className="friends-list__invite friends-list__action"
            icon={<Icon name="gamepad" />}
            aria-label={isTargetSending ? t('friends.invite.sending') : t('friends.list.invite')}
            aria-describedby={isInviteDisabled ? reasonId : undefined}
            disabled={isInviteDisabled}
            title={isInviteDisabled ? disabledReason : undefined}
            onClick={onInvite}
          >
            {isTargetSending ? t('friends.invite.sending') : t('friends.list.invite')}
          </Button>
        )}
        <Button
          size="small"
          variant="secondary"
          className="friends-list__remove friends-list__action"
          icon={<Icon name="trash" />}
          aria-label={t('friends.list.remove')}
          onClick={onRemove}
        >
          {t('friends.list.remove')}
        </Button>
      </div>

      {!isRowActivePending && isInviteDisabled && (
        <span id={reasonId} className="friends-list__sr-only">
          {disabledReason}
        </span>
      )}

      {inviteStatusText !== null && (
        <Typography as="p" variant="caption" color="muted" className="friends-list__invite-status">
          {inviteStatusText}
        </Typography>
      )}
    </>
  );
};
