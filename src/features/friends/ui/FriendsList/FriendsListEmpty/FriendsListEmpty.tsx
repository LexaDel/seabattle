import type { FC, RefObject } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Button, Typography } from '@/shared/ui';

import '../FriendsList.scss';
import './FriendsListEmpty.scss';

export interface FriendsListEmptyProps {
  contentRef?: RefObject<HTMLElement | null>;
  onAddFriend?: () => void;
}

export const FriendsListEmpty: FC<FriendsListEmptyProps> = ({ contentRef, onAddFriend }) => {
  const t = useTranslation();
  const handleRef = (element: HTMLDivElement | null) => {
    if (contentRef !== undefined) {
      contentRef.current = element;
    }
  };

  return (
    <div ref={handleRef} tabIndex={-1} className="friends-list friends-list--empty">
      <Typography variant="body" color="secondary">
        {t('friends.list.empty')}
      </Typography>
      {onAddFriend !== undefined && (
        <Button primary onClick={onAddFriend}>
          {t('friends.add.title')}
        </Button>
      )}
    </div>
  );
};
