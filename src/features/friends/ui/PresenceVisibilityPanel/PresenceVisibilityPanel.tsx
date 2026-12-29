import type { AuthUser } from '@/features/auth';
import type { MessageKey } from '@/shared/i18n';
import type { FC } from 'react';

import { AUTH_ME_QUERY_KEY } from '@/features/auth';
import { useTranslation } from '@/shared/i18n';
import { Alert, Button, Switch, Typography, VisuallyHidden } from '@/shared/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useState } from 'react';

import type { PresenceMode } from '../../model';

import { useSetPresenceModeMutation } from '../../api';
import { getFriendsErrorMessage, loadPresenceMode, savePresenceMode } from '../../model';

import './PresenceVisibilityPanel.scss';

export interface PresenceVisibilityPanelProps {
  userId: string;
}

export const PresenceVisibilityPanel: FC<PresenceVisibilityPanelProps> = ({ userId }) => {
  const t = useTranslation();
  const titleId = useId();
  const labelId = useId();
  const descriptionId = useId();
  const queryClient = useQueryClient();
  const { data: meUser } = useQuery<AuthUser | undefined>({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: () => Promise.resolve(queryClient.getQueryData<AuthUser>(AUTH_ME_QUERY_KEY)),
    enabled: false,
  });
  const serverMode = meUser?.presenceMode;
  const [override, setOverride] = useState<{
    userId: string;
    mode: PresenceMode;
    serverAtSet: PresenceMode | undefined;
    optimistic: boolean;
  } | null>(null);
  const [failedMode, setFailedMode] = useState<PresenceMode | null>(null);
  const [errorMessage, setErrorMessage] = useState<MessageKey | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const { mutateAsync, isPending } = useSetPresenceModeMutation();

  const activeOverride = override !== null && override.userId === userId ? override : null;
  const baseMode = serverMode ?? loadPresenceMode(userId);
  const mode: PresenceMode =
    activeOverride !== null &&
    (activeOverride.optimistic || serverMode === activeOverride.serverAtSet || serverMode === activeOverride.mode)
      ? activeOverride.mode
      : baseMode;
  const isInvisible = mode === 'INVISIBLE';

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== `seabattle.presence-mode.${userId}` && event.key !== null) {
        return;
      }

      const storedMode = loadPresenceMode(userId);
      setOverride({ userId, mode: storedMode, serverAtSet: serverMode, optimistic: false });
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [userId, serverMode]);

  const applyMode = async (nextMode: PresenceMode) => {
    const serverAtSet = serverMode;
    setOverride({ userId, mode: nextMode, serverAtSet, optimistic: true });
    setFailedMode(nextMode);
    setAnnouncement('');

    try {
      const response = await mutateAsync(nextMode);
      setErrorMessage(null);
      savePresenceMode(userId, response.mode);
      setOverride({ userId, mode: response.mode, serverAtSet, optimistic: false });
      setFailedMode(null);
      setAnnouncement(
        t(response.mode === 'INVISIBLE' ? 'friends.visibility.savedInvisible' : 'friends.visibility.savedAuto'),
      );
    } catch (error) {
      setOverride(null);
      setErrorMessage(getFriendsErrorMessage(error));
    }
  };

  const handleToggle = () => {
    const nextMode: PresenceMode = isInvisible ? 'AUTO' : 'INVISIBLE';
    void applyMode(nextMode);
  };

  const handleRetry = () => {
    if (isPending || failedMode === null) {
      return;
    }

    void applyMode(failedMode);
  };

  return (
    <section className="friends-visibility" aria-labelledby={titleId} aria-busy={isPending}>
      <Typography as="h2" variant="h3" id={titleId}>
        {t('friends.visibility.title')}
      </Typography>

      <div className="friends-visibility__row">
        <div className="friends-visibility__text">
          <Typography as="span" variant="body" weight="semibold" id={labelId}>
            {t('friends.visibility.offlineLabel')}
          </Typography>
          <Typography variant="small" color="secondary" id={descriptionId}>
            {t('friends.visibility.description')}
          </Typography>
        </div>

        <Switch
          checked={isInvisible}
          busy={isPending}
          aria-labelledby={labelId}
          aria-describedby={descriptionId}
          onChange={handleToggle}
        />
      </div>

      <Typography variant="small" color="secondary">
        {t(isInvisible ? 'friends.visibility.statusInvisible' : 'friends.visibility.statusAuto')}
      </Typography>

      {isPending && (
        <Typography variant="small" color="secondary" role="status">
          {t('friends.visibility.saving')}
        </Typography>
      )}

      <VisuallyHidden as="p" aria-live="polite" aria-atomic="true">
        {announcement}
      </VisuallyHidden>

      {errorMessage !== null && (
        <Alert variant="error" className="friends-visibility__error">
          <Typography as="span" color="inherit">
            {t(errorMessage)}
          </Typography>
          <Button
            size="small"
            className="friends-visibility__retry"
            aria-disabled={isPending || undefined}
            onClick={handleRetry}
          >
            {t('friends.retry')}
          </Button>
        </Alert>
      )}
    </section>
  );
};
