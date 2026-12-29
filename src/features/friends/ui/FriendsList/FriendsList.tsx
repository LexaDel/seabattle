import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Avatar, Button, Typography } from '@/shared/ui';
import { useId } from 'react';

import type { FriendView } from '../../model';

import { useFriendsQuery } from '../../api';

import './FriendsList.scss';

export interface FriendsListProps {
  onInvite?: (friend: FriendView) => void;
  onRemove?: (friend: FriendView) => void;
  onAddFriend?: () => void;
  activeInviteUserId?: string | null;
}

export const FriendsList: FC<FriendsListProps> = ({ onInvite, onRemove, onAddFriend, activeInviteUserId = null }) => {
  const t = useTranslation();
  const { data } = useFriendsQuery();
  const baseId = useId();

  if (data === undefined) {
    return null;
  }

  const { friends } = data;

  if (friends.length === 0) {
    return (
      <div className="friends-list friends-list--empty">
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
  }

  return (
    <section className="friends-list" aria-labelledby={`${baseId}-title`}>
      <Typography as="h3" variant="body" weight="semibold" id={`${baseId}-title`}>
        {t('friends.list.title')}
      </Typography>

      <ul className="friends-list__list">
        {friends.map((friend) => {
          const statusText = friend.online ? t('friends.list.online') : t('friends.list.offline');
          const isOtherInviteActive = activeInviteUserId !== null && activeInviteUserId !== friend.userId;
          const isInviteDisabled = !friend.online || isOtherInviteActive;
          const reasonId = `${baseId}-invite-reason-${friend.userId}`;
          const disabledReason = !friend.online ? t('friends.error.friendOffline') : t('friends.list.otherInviteHint');

          return (
            <li key={friend.userId} className="friends-list__item">
              <div className="friends-list__info">
                <Avatar size="sm" name={friend.displayName} aria-hidden="true" />
                <div className="friends-list__details">
                  <Typography
                    as="span"
                    variant="body"
                    weight="medium"
                    className="friends-list__name"
                    title={friend.displayName}
                  >
                    {friend.displayName}
                  </Typography>
                  <div className="friends-list__status">
                    <span
                      className={friend.online ? 'friends-list__dot friends-list__dot--online' : 'friends-list__dot'}
                      aria-hidden="true"
                    />
                    <Typography as="span" variant="caption" color="muted">
                      {statusText}
                    </Typography>
                  </div>
                </div>
              </div>

              <div className="friends-list__actions">
                <Button
                  size="small"
                  variant="secondary"
                  className="friends-list__invite"
                  disabled={isInviteDisabled}
                  title={isInviteDisabled ? disabledReason : undefined}
                  aria-describedby={isInviteDisabled ? reasonId : undefined}
                  onClick={() => {
                    onInvite?.(friend);
                  }}
                >
                  {t('friends.list.invite')}
                </Button>
                <Button
                  size="small"
                  variant="secondary"
                  className="friends-list__remove"
                  onClick={() => {
                    onRemove?.(friend);
                  }}
                >
                  {t('friends.list.remove')}
                </Button>
              </div>

              {isInviteDisabled && (
                <span id={reasonId} className="friends-list__sr-only">
                  {disabledReason}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
