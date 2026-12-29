import type { FC } from 'react';

import { PresenceVisibilityPanel } from '@/features/friends';

import './ProfileFriendsContent.scss';

interface ProfileFriendsContentProps {
  userId: string;
}

export const ProfileFriendsContent: FC<ProfileFriendsContentProps> = ({ userId }) => (
  <div className="profile-friends-content">
    <PresenceVisibilityPanel key={userId} userId={userId} />
  </div>
);
