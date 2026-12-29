import type { FC } from 'react';

import { AddFriendModal, FriendRequestsPanel, FriendsList, PresenceVisibilityPanel } from '@/features/friends';
import { useTranslation } from '@/shared/i18n';
import { Button } from '@/shared/ui';
import { useState } from 'react';

import './ProfileFriendsContent.scss';

interface ProfileFriendsContentProps {
  userId: string;
}

export const ProfileFriendsContent: FC<ProfileFriendsContentProps> = ({ userId }) => {
  const t = useTranslation();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  return (
    <div className="profile-friends-content">
      <PresenceVisibilityPanel key={userId} userId={userId} />

      <div className="profile-friends-content__actions">
        <Button
          primary
          onClick={() => {
            setIsAddModalOpen(true);
          }}
        >
          {t('friends.add.title')}
        </Button>
      </div>

      <FriendRequestsPanel />

      <FriendsList />

      {isAddModalOpen && (
        <AddFriendModal
          onClose={() => {
            setIsAddModalOpen(false);
          }}
        />
      )}
    </div>
  );
};
