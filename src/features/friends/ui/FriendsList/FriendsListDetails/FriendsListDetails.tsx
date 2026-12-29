import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Typography } from '@/shared/ui';

import './FriendsListDetails.scss';

export interface FriendsListDetailsProps {
  displayName: string;
  online: boolean;
}

export const FriendsListDetails: FC<FriendsListDetailsProps> = ({ displayName, online }) => {
  const t = useTranslation();

  return (
    <div className="friends-list__details">
      <Typography as="span" variant="body" weight="medium" className="friends-list__name" title={displayName}>
        {displayName}
      </Typography>
      <div className="friends-list__status">
        <span
          className={online ? 'friends-list__dot friends-list__dot--online' : 'friends-list__dot'}
          aria-hidden="true"
        />
        <Typography as="span" variant="caption" color="muted">
          {online ? t('friends.list.online') : t('friends.list.offline')}
        </Typography>
      </div>
    </div>
  );
};
