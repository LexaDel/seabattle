import type { MessageKey } from '@/shared/i18n';
import type { BattleInviteView } from '@seabattle/game-protocol';
import type { FC } from 'react';

import { Avatar } from '@/shared/ui';

import type { FriendView } from '../../../model';

import { FriendInviteActions } from '../FriendInviteActions';
import { FriendInviteErrorAlert } from '../FriendInviteErrorAlert';
import { FriendsListDetails } from '../FriendsListDetails';

import './FriendsListRow.scss';

export interface FriendsListRowProps {
  friend: FriendView;
  rowInvite: BattleInviteView | null;
  activeInviteUserId: string | null;
  isInviteSending: boolean;
  sendingFriendUserId: string | null;
  isCancellingInvite: boolean;
  remainingSecondsOverride?: number;
  reasonId: string;
  errorMessageKey?: MessageKey;
  onInvite: () => void;
  onCancelInvite: () => void;
  onRetryInvite: () => void;
  onRemove: () => void;
}

export const FriendsListRow: FC<FriendsListRowProps> = ({
  friend,
  rowInvite,
  activeInviteUserId,
  isInviteSending,
  sendingFriendUserId,
  isCancellingInvite,
  remainingSecondsOverride,
  reasonId,
  errorMessageKey,
  onInvite,
  onCancelInvite,
  onRetryInvite,
  onRemove,
}) => {
  const isTargetSending = isInviteSending && sendingFriendUserId === friend.userId;

  return (
    <li className="friends-list__item" aria-busy={isTargetSending || undefined}>
      <div className="friends-list__info">
        <Avatar size="sm" name={friend.displayName} aria-hidden="true" />
        <FriendsListDetails displayName={friend.displayName} online={friend.online} />
      </div>

      <FriendInviteActions
        key={rowInvite?.id ?? 'none'}
        friendOnline={friend.online}
        friendUserId={friend.userId}
        outgoingInvite={rowInvite}
        activeInviteUserId={activeInviteUserId}
        isInviteSending={isInviteSending}
        isTargetSending={isTargetSending}
        isCancellingInvite={isCancellingInvite}
        remainingSecondsOverride={remainingSecondsOverride}
        reasonId={reasonId}
        onInvite={onInvite}
        onCancelInvite={onCancelInvite}
        onRemove={onRemove}
      />

      {errorMessageKey !== undefined && <FriendInviteErrorAlert messageKey={errorMessageKey} onRetry={onRetryInvite} />}
    </li>
  );
};
