import type { MessageKey } from '@/shared/i18n';
import type { BattleInviteView } from '@seabattle/game-protocol';
import type { FC, RefObject } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Typography } from '@/shared/ui';
import { useId } from 'react';

import type { FriendView, OutgoingInviteError } from '../../../model';

import { FriendsListRow } from '../FriendsListRow';

import '../FriendsList.scss';
import './FriendsListSection.scss';

export interface FriendsListSectionProps {
  friends: FriendView[];
  outgoingInvite: BattleInviteView | null;
  activeInviteUserId: string | null;
  isInviteSending: boolean;
  sendingFriendUserId: string | null;
  isCancellingInvite: boolean;
  inviteError: OutgoingInviteError | null;
  remainingSecondsOverride?: number;
  contentRef?: RefObject<HTMLElement | null>;
  onInvite: (friend: FriendView) => void;
  onCancelInvite: () => void;
  onRetryInvite: () => void;
  onRequestRemove: (friend: FriendView) => void;
}

function getRowErrorMessageKey(
  friends: FriendView[],
  inviteError: OutgoingInviteError | null,
  friendUserId: string,
): MessageKey | undefined {
  if (inviteError === null) {
    return undefined;
  }
  const targetInList = friends.find((friend) => friend.userId === inviteError.friendUserId);
  if (targetInList !== undefined) {
    return targetInList.userId === friendUserId ? inviteError.messageKey : undefined;
  }
  return friends[0]?.userId === friendUserId ? inviteError.messageKey : undefined;
}

export const FriendsListSection: FC<FriendsListSectionProps> = ({
  friends,
  outgoingInvite,
  activeInviteUserId,
  isInviteSending,
  sendingFriendUserId,
  isCancellingInvite,
  inviteError,
  remainingSecondsOverride,
  contentRef,
  onInvite,
  onCancelInvite,
  onRetryInvite,
  onRequestRemove,
}) => {
  const t = useTranslation();
  const baseId = useId();

  return (
    <section ref={contentRef} tabIndex={-1} className="friends-list" aria-labelledby={`${baseId}-title`}>
      <Typography as="h3" variant="body" weight="semibold" id={`${baseId}-title`}>
        {t('friends.list.title')}
      </Typography>

      <ul className="friends-list__list">
        {friends.map((friend) => {
          const rowErrorKey = getRowErrorMessageKey(friends, inviteError, friend.userId);
          const rowInvite =
            outgoingInvite !== null && outgoingInvite.invitee.userId === friend.userId ? outgoingInvite : null;

          return (
            <FriendsListRow
              key={friend.userId}
              friend={friend}
              rowInvite={rowInvite}
              activeInviteUserId={activeInviteUserId}
              isInviteSending={isInviteSending}
              sendingFriendUserId={sendingFriendUserId}
              isCancellingInvite={isCancellingInvite}
              remainingSecondsOverride={remainingSecondsOverride}
              reasonId={`${baseId}-invite-reason-${friend.userId}`}
              errorMessageKey={rowErrorKey}
              onInvite={() => onInvite(friend)}
              onCancelInvite={onCancelInvite}
              onRetryInvite={onRetryInvite}
              onRemove={() => onRequestRemove(friend)}
            />
          );
        })}
      </ul>
    </section>
  );
};
