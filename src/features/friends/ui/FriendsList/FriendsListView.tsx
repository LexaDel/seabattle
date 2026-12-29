import type { Translate } from '@/shared/i18n';
import type { BattleInviteView } from '@seabattle/game-protocol';
import type { FC, RefObject } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Typography } from '@/shared/ui';

import type { FriendView, OutgoingInviteError } from '../../model';

import { getBattleInviteStatusMessageKey } from '../../model';
import { FriendsListEmpty } from './FriendsListEmpty';
import { FriendsListSection } from './FriendsListSection';

import './FriendsList.scss';

export interface FriendsListViewProps {
  friends: FriendView[];
  outgoingInvite: BattleInviteView | null;
  activeInviteUserId: string | null;
  isInviteSending: boolean;
  sendingFriendUserId: string | null;
  isCancellingInvite: boolean;
  inviteError: OutgoingInviteError | null;
  announcement: string;
  remainingSecondsOverride?: number;
  onInvite: (friend: FriendView) => void;
  onCancelInvite: () => void;
  onRetryInvite: () => void;
  onRequestRemove: (friend: FriendView) => void;
  onAddFriend?: () => void;
  contentRef?: RefObject<HTMLElement | null>;
}

function getInviteLiveText(invite: BattleInviteView | null, t: Translate): string {
  if (invite === null) {
    return '';
  }
  if (invite.status === 'PENDING') {
    return t('friends.invite.sentAnnouncement', { name: invite.invitee.displayName });
  }
  return t(getBattleInviteStatusMessageKey(invite.status));
}

export const FriendsListView: FC<FriendsListViewProps> = ({
  friends,
  outgoingInvite,
  activeInviteUserId,
  isInviteSending,
  sendingFriendUserId,
  isCancellingInvite,
  inviteError,
  announcement,
  remainingSecondsOverride,
  onInvite,
  onCancelInvite,
  onRetryInvite,
  onRequestRemove,
  onAddFriend,
  contentRef,
}) => {
  const t = useTranslation();
  const inviteLiveText = getInviteLiveText(outgoingInvite, t);

  return (
    <>
      {friends.length === 0 ? (
        <FriendsListEmpty contentRef={contentRef} onAddFriend={onAddFriend} />
      ) : (
        <FriendsListSection
          friends={friends}
          outgoingInvite={outgoingInvite}
          activeInviteUserId={activeInviteUserId}
          isInviteSending={isInviteSending}
          sendingFriendUserId={sendingFriendUserId}
          isCancellingInvite={isCancellingInvite}
          inviteError={inviteError}
          remainingSecondsOverride={remainingSecondsOverride}
          contentRef={contentRef}
          onInvite={onInvite}
          onCancelInvite={onCancelInvite}
          onRetryInvite={onRetryInvite}
          onRequestRemove={onRequestRemove}
        />
      )}

      <Typography as="p" variant="small" aria-live="polite" aria-atomic="true" className="friends-list__sr-only">
        {announcement}
      </Typography>
      <Typography
        as="p"
        variant="small"
        aria-live="polite"
        aria-atomic="true"
        className="friends-list__invite-live friends-list__sr-only"
      >
        {inviteLiveText}
      </Typography>
    </>
  );
};
