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
  const hookInvite = useOutgoingBattleInvite({ currentUserId, onOpenOnlineLobby });

  const contentRef = useRef<HTMLElement | null>(null);
  const [friendToRemove, setFriendToRemove] = useState<FriendView | null>(null);
  const [removedFriendName, setRemovedFriendName] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    if (removedFriendName !== null) {
      contentRef.current?.focus();
    }
  }, [removedFriendName]);

  if (data === undefined) {
    return null;
  }

  const handleRemoved = (removedFriend: FriendView) => {
    setFriendToRemove(null);
    setRemovedFriendName(removedFriend.displayName);
    setAnnouncement(t('friends.remove.removed', { name: removedFriend.displayName }));
  };

  return (
    <>
      <FriendsListView
        friends={data.friends}
        outgoingInvite={hookInvite.outgoingInvite}
        activeInviteUserId={hookInvite.activeInviteUserId}
        isInviteSending={hookInvite.isSending}
        sendingFriendUserId={hookInvite.sendingFriendUserId}
        isCancellingInvite={hookInvite.isCancelling}
        inviteError={hookInvite.error}
        announcement={announcement}
        onInvite={(friend) => void hookInvite.sendInvite(friend)}
        onCancelInvite={() => void hookInvite.cancelActiveInvite()}
        onRetryInvite={() => void hookInvite.retryLastAction()}
        onRequestRemove={setFriendToRemove}
        onAddFriend={onAddFriend}
        contentRef={contentRef}
      />

      {friendToRemove !== null && (
        <RemoveFriendModal friend={friendToRemove} onClose={() => setFriendToRemove(null)} onRemoved={handleRemoved} />
      )}
    </>
  );
};
