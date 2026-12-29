import type { Translate } from '@/shared/i18n';
import type { BattleInviteView } from '@seabattle/game-protocol';
import type { FC, RefObject } from 'react';

import { useTranslation } from '@/shared/i18n';
import { useCountdown } from '@/shared/lib';
import { VisuallyHidden } from '@/shared/ui';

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

function getInviteLiveText(invite: BattleInviteView | null, remainingSeconds: number, t: Translate): string {
  if (invite === null) {
    return '';
  }
  if (invite.status === 'PENDING') {
    return remainingSeconds > 0
      ? t('friends.invite.sentAnnouncement', { name: invite.invitee.displayName })
      : t('friends.invite.status.expired');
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
  const pendingDeadline =
    outgoingInvite !== null && outgoingInvite.status === 'PENDING' ? outgoingInvite.expiresAt : null;
  const countedSeconds = useCountdown(pendingDeadline);
  const remainingSeconds = remainingSecondsOverride ?? countedSeconds;
  const inviteLiveText = getInviteLiveText(outgoingInvite, remainingSeconds, t);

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

      <VisuallyHidden as="p" aria-live="polite" aria-atomic="true">
        {announcement}
      </VisuallyHidden>
      <VisuallyHidden as="p" aria-live="polite" aria-atomic="true">
        {inviteLiveText}
      </VisuallyHidden>
    </>
  );
};
