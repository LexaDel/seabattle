import type { FC } from 'react';

import { AddFriendModal, FriendRequestsPanel, FriendsList, PresenceVisibilityPanel } from '@/features/friends';
import { useTranslation } from '@/shared/i18n';
import { Button } from '@/shared/ui';
import { useState } from 'react';

import './ProfileFriendsContent.scss';

interface ProfileFriendsContentProps {
  userId: string;
  onOpenOnlineLobby?: () => void;
}

export const ProfileFriendsContent: FC<ProfileFriendsContentProps> = ({ userId, onOpenOnlineLobby }) => {
  const t = useTranslation();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const handleOpenAddModal = () => {
    setIsAddModalOpen(true);
  };
  const handleCloseAddModal = () => {
    setIsAddModalOpen(false);
  };

  return (
    <div className="profile-friends-content">
      <PresenceVisibilityPanel key={userId} userId={userId} />

      <div className="profile-friends-content__actions">
        <Button primary onClick={handleOpenAddModal}>
          {t('friends.add.title')}
        </Button>
      </div>

      <FriendRequestsPanel />

      <FriendsList currentUserId={userId} onOpenOnlineLobby={onOpenOnlineLobby} />

      {isAddModalOpen && <AddFriendModal onClose={handleCloseAddModal} />}
    </div>
  );
};
