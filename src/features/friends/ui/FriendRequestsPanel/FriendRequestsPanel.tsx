import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Alert, Avatar, Button, Typography } from '@/shared/ui';
import { useId, useState } from 'react';

import { useFriendsQuery } from '../../api';
import { getFriendsErrorMessage } from '../../model';
import { FriendRequestItem } from './FriendRequestItem';

import './FriendRequestsPanel.scss';

export const FriendRequestsPanel: FC = () => {
  const t = useTranslation();
  const { data, error, isLoading, isFetching, refetch } = useFriendsQuery();
  const [isRetrying, setIsRetrying] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const incomingTitleId = useId();
  const outgoingTitleId = useId();

  const handleRetryOverview = async () => {
    if (isFetching || isRetrying) {
      return;
    }

    setIsRetrying(true);
    try {
      await refetch();
    } finally {
      setIsRetrying(false);
    }
  };

  const isOverviewRetrying = isRetrying || isFetching;

  return (
    <div className="friend-requests" aria-busy={isFetching || undefined}>
      {isLoading && !isRetrying && (
        <Typography variant="small" color="secondary" role="status">
          {t('friends.overview.loading')}
        </Typography>
      )}

      {(error !== null || isRetrying) && (
        <Alert variant="error" className="friend-requests__overview-error" aria-busy={isOverviewRetrying || undefined}>
          <Typography as="span" color="inherit">
            {error !== null ? t(getFriendsErrorMessage(error)) : t('friends.overview.loading')}
          </Typography>
          <Button
            size="small"
            variant="secondary"
            className="friend-requests__retry"
            aria-disabled={isOverviewRetrying || undefined}
            onClick={() => {
              void handleRetryOverview();
            }}
          >
            {t('friends.retry')}
          </Button>
        </Alert>
      )}

      {data !== undefined && data.incoming.length > 0 && (
        <section className="friend-requests__section" aria-labelledby={incomingTitleId}>
          <Typography as="h3" variant="body" weight="semibold" id={incomingTitleId}>
            {t('friends.requests.incomingTitle')}
          </Typography>
          <ul className="friend-requests__list">
            {data.incoming.map((request) => (
              <FriendRequestItem key={request.id} request={request} onAnnounce={setAnnouncement} />
            ))}
          </ul>
        </section>
      )}

      {data !== undefined && data.outgoing.length > 0 && (
        <section className="friend-requests__section" aria-labelledby={outgoingTitleId}>
          <Typography as="h3" variant="body" weight="semibold" id={outgoingTitleId}>
            {t('friends.requests.outgoingTitle')}
          </Typography>
          <ul className="friend-requests__list">
            {data.outgoing.map((request) => {
              const receiverName = request.receiver.displayName;

              return (
                <li key={request.id} className="friend-requests__item">
                  <div className="friend-requests__item-main">
                    <Avatar size="sm" name={receiverName} aria-hidden="true" />
                    <Typography
                      as="span"
                      variant="body"
                      weight="medium"
                      className="friend-requests__name"
                      title={receiverName}
                    >
                      {receiverName}
                    </Typography>
                  </div>
                  <Typography as="span" variant="caption" color="muted" className="friend-requests__status">
                    {t('friends.requests.waiting')}
                  </Typography>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <Typography as="p" variant="small" aria-live="polite" aria-atomic="true" className="friend-requests__sr-only">
        {announcement}
      </Typography>
    </div>
  );
};
