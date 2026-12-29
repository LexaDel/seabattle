import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { useEffect, useRef, useState } from 'react';

import type { FriendView } from '../../model';

import { useFriendsQuery } from '../../api';
import { useOutgoingBattleInvite } from '../../model';
import { RemoveFriendModal } from '../RemoveFriendModal';
import { FriendsListView } from './FriendsListView';

import './FriendsList.scss';

export interface FriendsListProps {
  currentUserId?: string;
  onOpenOnlineLobby?: () => void;
  onAddFriend?: () => void;
}

export const FriendsList: FC<FriendsListProps> = ({ currentUserId, onOpenOnlineLobby, onAddFriend }) => {
  const t = useTranslation();
  const { data } = useFriendsQuery();
  const {
    sendInvite,
    cancelActiveInvite,
    retryLastAction,
    outgoingInvite,
    activeInviteUserId,
    isSending,
    sendingFriendUserId,
    isCancelling,
    error: inviteError,
  } = useOutgoingBattleInvite({ currentUserId, onOpenOnlineLobby });

  const contentRef = useRef<HTMLElement | null>(null);
  const [friendToRemove, setFriendToRemove] = useState<FriendView | null>(null);
  const [removedFriendName, setRemovedFriendName] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    if (removedFriendName !== null) {
      contentRef.current?.focus();
    }
  }, [removedFriendName]);

  const handleInvite = (friend: FriendView) => {
    void sendInvite(friend);
  };

  const handleCancelInvite = () => {
    void cancelActiveInvite();
  };

  const handleRetryInvite = () => {
    void retryLastAction();
  };

  const handleCloseRemoveModal = () => {
    setFriendToRemove(null);
  };

  const handleRemoved = (removedFriend: FriendView) => {
    setFriendToRemove(null);
    setRemovedFriendName(removedFriend.displayName);
    setAnnouncement(t('friends.remove.removed', { name: removedFriend.displayName }));
  };

  if (data === undefined) {
    return null;
  }

  return (
    <>
      <FriendsListView
        friends={data.friends}
        outgoingInvite={outgoingInvite}
        activeInviteUserId={activeInviteUserId}
        isInviteSending={isSending}
        sendingFriendUserId={sendingFriendUserId}
        isCancellingInvite={isCancelling}
        inviteError={inviteError}
        announcement={announcement}
        onInvite={handleInvite}
        onCancelInvite={handleCancelInvite}
        onRetryInvite={handleRetryInvite}
        onRequestRemove={setFriendToRemove}
        onAddFriend={onAddFriend}
        contentRef={contentRef}
      />

      {friendToRemove !== null && (
        <RemoveFriendModal friend={friendToRemove} onClose={handleCloseRemoveModal} onRemoved={handleRemoved} />
      )}
    </>
  );
};
